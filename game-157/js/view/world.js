// The road: a tilt-shift diorama of the kingdom of Aldmere from the Hollow Citadel (north, z −100) to Saltmere on the
// southern sea (z +100). Reads G; never changes it.
//
// The land is Hollowed (grey) ahead of Corwen and gets its colour back behind him: each chapter's band is coloured
// by how much of it has been restored. The party walks the road as painted miniatures, the camera hangs high above
// on a long lens, and the stage's tilt-shift blur does the rest.

import * as THREE from 'three';
import { NODES, NODE, CHAPTERS, VILLAGES } from '../sim/data/world.js';
import { hash3 } from '../rng.js';
import { setHollow } from './models.js';

const W = 120, D = 230;          // terrain size (x across, z north–south)
const SEA = 0;                   // water level
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

function vnoise(x, z, s = 1) {
    const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    const a = hash3(xi, zi, s), b = hash3(xi + 1, zi, s), c = hash3(xi, zi + 1, s), d = hash3(xi + 1, zi + 1, s);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
const fbm = (x, z, s = 1) => vnoise(x, z, s) * 0.55 + vnoise(x * 2.1, z * 2.1, s + 7) * 0.3 + vnoise(x * 4.3, z * 4.3, s + 13) * 0.15;

/** Where the sea is: south of a wavy coastline, with Saltmere's point sticking out. */
function seaDepth(x, z) {
    const coast = 86 + Math.sin(x * 0.11) * 3 + Math.sin(x * 0.27 + 1) * 1.5 - (x > 14 && x < 34 ? 4 : 0) + (x > 22 && x < 32 ? 9 : 0);
    return z - coast;                // > 0 is sea
}

/** The river Aldwater: from Lockford down through Greyfen. */
const RIVER = [[-30, -40], [-8, -35], [-18, -26], [-12, -18], [0, -12], [8, -6], [14, 0], [8, 8], [-2, 14], [-14, 18], [-30, 20], [-60, 24]];
function riverDist(x, z) {
    let best = 1e9;
    for (let i = 0; i < RIVER.length - 1; i++) {
        const [ax, az] = RIVER[i], [bx, bz] = RIVER[i + 1];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
        const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
        best = Math.min(best, Math.hypot(ax + t * dx - x, az + t * dz - z));
    }
    return best;
}

export function heightAt(x, z) {
    let h = 1.0 + fbm(x * 0.05, z * 0.05, 3) * 3.4 + fbm(x * 0.18, z * 0.18, 17) * 0.8;
    // the Citadel crag
    h += 9 * smooth(16, 0, Math.hypot(x - 0, z + 96)) ;
    // Skyreach mountains: a ridge across the map with a pass at the road
    const ridge = smooth(18, 0, Math.abs(z - 63));
    const pass = 1 - 0.75 * smooth(14, 2, Math.abs(x - 12));
    h += ridge * (6 + fbm(x * 0.12, z * 0.12, 9) * 9) * pass;
    // Thornwood rolls
    h += smooth(14, 0, Math.abs(z - 38)) * fbm(x * 0.15, z * 0.15, 5) * 2;
    // river valley
    const rd = riverDist(x, z);
    h = lerp(h, -0.6, smooth(4.5, 1.2, rd) * (z > -42 && z < 26 ? 1 : 0));
    // fen: flatten toward the water
    h = lerp(h, 0.35, smooth(14, 2, Math.hypot(x - 8, z - 8)) * 0.7);
    // the coast slopes into the sea
    const sd = seaDepth(x, z);
    h = lerp(h, -3, smooth(-4, 6, sd));
    return h;
}

/** Full-colour palette for a point, by region. */
function landColor(x, z, h, out) {
    const n = fbm(x * 0.2, z * 0.2, 11);
    let c;
    if (z < -74) c = [0.36, 0.34, 0.38];                                   // Citadel ash
    else if (z < -38) c = [0.62 + n * 0.1, 0.55 + n * 0.08, 0.32];          // Marches wheat
    else if (z < -8) c = [0.36 + n * 0.1, 0.58 + n * 0.1, 0.3];             // river meadows
    else if (z < 22) c = [0.3 + n * 0.06, 0.45 + n * 0.08, 0.34];            // Greyfen
    else if (z < 50) c = [0.2 + n * 0.06, 0.38 + n * 0.1, 0.18];             // Thornwood
    else if (z < 76) c = h > 4 ? [0.92, 0.94, 0.98] : [0.62, 0.68, 0.6];    // Skyreach snow
    else c = [0.5 + n * 0.1, 0.62 + n * 0.08, 0.36];                         // coast grass
    const sd = seaDepth(x, z);
    if (sd > -3 && sd < 1.5) c = [0.86, 0.78, 0.58];                          // beach
    if (riverDist(x, z) < 2.2 && z > -42 && z < 26) c = [0.36, 0.42, 0.32];
    if (h > 7 && z > 48 && z < 78) c = [0.95, 0.96, 1.0];
    out[0] = c[0]; out[1] = c[1]; out[2] = c[2];
}

const chapterOfZ = (z) => z < -74 ? 0 : z < -38 ? 1 : z < -8 ? 2 : z < 22 ? 3 : z < 50 ? 4 : z < 76 ? 5 : z < 92 ? 6 : 7;

// ---------------------------------------------------------------- props
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...extra });
function cottage(color = 0xe8dcc6, roof = 0x8a4a3a) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.1), mat(color));
    body.position.y = 0.5; body.castShadow = body.receiveShadow = true;
    const r = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.8, 4), mat(roof));
    r.position.y = 1.4; r.rotation.y = Math.PI / 4; r.scale.set(1, 1, 0.8); r.castShadow = true;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffc46b, emissiveIntensity: 0 }));
    win.position.set(0.3, 0.55, 0.56);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.5), mat(0x5a3a2a));
    door.position.set(-0.3, 0.25, 0.56);
    g.add(body, r, win, door);
    g.userData.window = win;
    return g;
}
function campfire() {
    const g = new THREE.Group();
    for (let i = 0; i < 6; i++) {
        const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16), mat(0x777066));
        s.position.set(Math.cos(i) * 0.4, 0.08, Math.sin(i) * 0.4);
        g.add(s);
    }
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 7), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.6, 0.4), toneMapped: false }));
    fire.position.y = 0.3;
    g.add(fire);
    const tent = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.0, 4), mat(0xc8b48a));
    tent.position.set(-1.0, 0.5, -0.6); tent.rotation.y = Math.PI / 4; tent.castShadow = true;
    g.add(tent);
    g.userData.fire = fire;
    return g;
}
function banner(color) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), mat(0x4a3a2a));
    pole.position.y = 1.1; pole.castShadow = true;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.set(0.47, 1.85, 0);
    g.add(pole, flag);
    g.userData.flag = flag;
    return g;
}
function crystal(color) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.8, roughness: 0.3 }));
    m.position.y = 1.4; m.scale.y = 1.7;
    return m;
}

function landmark(kind) {
    const g = new THREE.Group();
    if (kind === 'citadel') {
        const m = mat(0x2e2a36);
        for (const [x, z, h, r] of [[0, 0, 9, 1.6], [-3, 1, 6, 1], [3, 1, 6.5, 1], [-1.5, -2.5, 7.5, 0.9], [1.8, -2, 5, 0.8]]) {
            const t = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, h, 7), m);
            t.position.set(x, h / 2, z); t.castShadow = true;
            const s = new THREE.Mesh(new THREE.ConeGeometry(r * 0.9, h * 0.4, 7), m);
            s.position.set(x, h + h * 0.2, z);
            g.add(t, s);
        }
        const glow = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.9, 2.6), toneMapped: false }));
        glow.position.set(0, 9.5, 0);
        g.add(glow);
    } else if (kind === 'abbey') {
        const m = mat(0x9a9488);
        const nave = new THREE.Mesh(new THREE.BoxGeometry(4, 2, 1.8), m); nave.position.y = 1;
        const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 1.3, 4, 3), mat(0x4a4e5a)); roof.rotation.z = Math.PI / 2; roof.position.y = 2.4; roof.scale.set(1, 1, 0.8);
        const tower = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5, 1.2), m); tower.position.set(2.4, 2.5, 0);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.6, 4), mat(0x4a4e5a)); spire.position.set(2.4, 5.8, 0); spire.rotation.y = Math.PI / 4;
        for (const o of [nave, roof, tower, spire]) o.castShadow = true;
        g.add(nave, roof, tower, spire);
    } else if (kind === 'observatory') {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 2, 12), mat(0x8a8a90)); base.position.y = 1;
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xb08a4a, { metalness: 0.4, roughness: 0.5 })); dome.position.y = 2;
        const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 2.2, 8), mat(0x8a6a3a, { metalness: 0.5 })); scope.position.set(0.6, 3, 0); scope.rotation.z = -0.8;
        for (const o of [base, dome, scope]) o.castShadow = true;
        g.add(base, dome, scope);
    } else if (kind === 'lighthouse') {
        const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 7, 12), mat(0xf2efe6)); tw.position.y = 3.5; tw.castShadow = true;
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.8, 12), mat(0xb03a2a)); band.position.y = 4.4;
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.8, 10), new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xffd88a, emissiveIntensity: 0.1 })); lamp.position.y = 7.4;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.8, 10), mat(0x2a2a2a)); cap.position.y = 8.2;
        g.add(tw, band, lamp, cap);
        g.rotation.z = 0.06;                 // it leans a little to the left
        g.userData.lamp = lamp;
    } else if (kind === 'oak') {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 4, 8), mat(0x4a3a28)); trunk.position.y = 2; trunk.castShadow = true;
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(3, 1), mat(0x3a6a2a)); crown.position.y = 5.2; crown.castShadow = true;
        g.add(trunk, crown);
        g.userData.crown = crown;
    } else if (kind === 'lock') {
        const m = mat(0x7a7468);
        for (const x of [-1.4, 1.4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.2, 1.4), m); p.position.set(x, 1.1, 0); p.castShadow = true; g.add(p); }
        const gate = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 0.25), mat(0x5a4030)); gate.position.y = 0.8; g.add(gate);
    } else if (kind === 'windmill') {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1, 3.2, 8), mat(0x9a8a70)); t.position.y = 1.6; t.castShadow = true;
        const blades = new THREE.Group();
        for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.4, 0.05), mat(0xd8cdb0)); b.position.y = 1.2; const h = new THREE.Group(); h.add(b); h.rotation.z = i * Math.PI / 2; blades.add(h); }
        blades.position.set(0, 3, 0.75);
        g.add(t, blades);
        g.userData.blades = blades;
    }
    return g;
}

// ---------------------------------------------------------------- the world
export class World {
    constructor(models) {
        this.models = models;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(28, 1, 1, 700);
        this.camPos = new THREE.Vector3(0, 60, -40);
        this.lookAt = new THREE.Vector3(0, 0, -90);
        this.time = 0;
        this.nodeObjs = {};
        this.villageHouses = {};
        this.restored = new Array(8).fill(-1);
        this.party = [];                 // { kind, obj, pos }
        this.path = [];                  // the current walk, as points
        this.walkT = 0;
        this.walking = false;

        this._sky();
        this._lights();
        this._terrain();
        this._water();
        this._trees();
        this._fields();
        this._paths();
        this._nodes();
        this._landmarks();
        this._particles();
    }

    _sky() {
        const c = document.createElement('canvas');
        c.width = 4; c.height = 256;
        const g = c.getContext('2d');
        const grad = g.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0, '#7f9ccf'); grad.addColorStop(0.55, '#e9cfa6'); grad.addColorStop(1, '#f6e3c3');
        g.fillStyle = grad; g.fillRect(0, 0, 4, 256);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        this.scene.background = tex;
        this.scene.fog = new THREE.Fog(0xd8c4a4, 110, 320);
    }

    _lights() {
        this.hemi = new THREE.HemisphereLight(0xdfe8ff, 0x5a4a3a, 0.85);
        this.scene.add(this.hemi);
        this.sun = new THREE.DirectionalLight(0xfff0d8, 2.1);
        this.sun.position.set(-30, 60, -20);
        this.sun.castShadow = true;
        this.sun.shadow.mapSize.set(2048, 2048);
        const sc = this.sun.shadow.camera;
        sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 10; sc.far = 160;
        this.sun.shadow.bias = -0.0008;
        this.scene.add(this.sun, this.sun.target);
    }

    _terrain() {
        const segX = 150, segZ = 280;
        const geo = new THREE.PlaneGeometry(W, D, segX, segZ);
        geo.rotateX(-Math.PI / 2);
        const pos = geo.attributes.position;
        const n = pos.count;
        this.full = new Float32Array(n * 3);
        this.grey = new Float32Array(n * 3);
        this.vch = new Uint8Array(n);
        const col = new Float32Array(n * 3);
        const c = [0, 0, 0];
        for (let i = 0; i < n; i++) {
            const x = pos.getX(i), z = pos.getZ(i);
            const h = heightAt(x, z);
            pos.setY(i, h);
            landColor(x, z, h, c);
            const lin = (v) => Math.pow(Math.max(0, v), 2.2);           // vertex colours are linear light
            this.full.set([lin(c[0]), lin(c[1]), lin(c[2])], i * 3);
            const g = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) * 0.7 + 0.04;
            this.grey.set([lin(g * 0.95), lin(g * 0.96), lin(g * 1.03)], i * 3);
            this.vch[i] = chapterOfZ(z);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        geo.computeVertexNormals();
        this.terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
        this.terrain.receiveShadow = true;
        this.scene.add(this.terrain);
    }

    _water() {
        const geo = new THREE.PlaneGeometry(W * 3, D * 2, 1, 1);
        geo.rotateX(-Math.PI / 2);
        this.waterMat = new THREE.MeshStandardMaterial({ color: 0x3f7f9f, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.88 });
        this.water = new THREE.Mesh(geo, this.waterMat);
        this.water.position.y = SEA - 0.2;
        this.water.receiveShadow = true;
        this.scene.add(this.water);
    }

    _trees() {
        const pine = new THREE.ConeGeometry(0.9, 2.6, 6); pine.translate(0, 1.6, 0);
        const round = new THREE.IcosahedronGeometry(1.1, 0); round.translate(0, 1.7, 0);
        const trunk = new THREE.CylinderGeometry(0.15, 0.22, 0.8, 5); trunk.translate(0, 0.4, 0);
        const spots = [];
        for (let i = 0; i < 2600; i++) {
            const x = (hash3(i, 1, 77) - 0.5) * W * 0.96, z = (hash3(i, 2, 77) - 0.5) * D * 0.96;
            const h = heightAt(x, z);
            if (h < 0.4 || seaDepth(x, z) > -3) continue;
            const ch = chapterOfZ(z);
            const dense = ch === 4 ? 0.75 : ch === 3 ? 0.35 : ch === 5 ? 0.3 : ch === 2 ? 0.2 : ch === 6 || ch === 7 ? 0.08 : ch === 1 ? 0.06 : 0.02;
            if (hash3(i, 3, 77) > dense) continue;
            // keep clear of the road nodes
            if (NODES.some((n) => Math.hypot(n.x - x, n.z - z) < 3.5)) continue;
            spots.push({ x, z, h, ch, s: 0.7 + hash3(i, 4, 77) * 0.7, pine: ch === 5 || ch === 4 ? hash3(i, 5, 77) < 0.7 : hash3(i, 5, 77) < 0.25 });
        }
        const mk = (geo, list, color) => {
            const m = new THREE.InstancedMesh(geo, mat(color), list.length);
            m.castShadow = true; m.receiveShadow = true;
            const o = new THREE.Object3D();
            list.forEach((t, k) => { o.position.set(t.x, t.h, t.z); o.scale.setScalar(t.s); o.rotation.y = t.x * 3; o.updateMatrix(); m.setMatrixAt(k, o.matrix); });
            m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
            this.scene.add(m);
            return m;
        };
        this.pines = spots.filter((t) => t.pine);
        this.rounds = spots.filter((t) => !t.pine);
        this.pineMesh = mk(pine, this.pines, 0xffffff);
        this.roundMesh = mk(round, this.rounds, 0xffffff);
        this.trunkMesh = mk(trunk, spots, 0x5a4330);
        this.allTrees = spots;
    }

    _fields() {
        // wheat strips and hayricks in the Marches, cottages scattered along the river
        const rows = [];
        for (let i = 0; i < 46; i++) {
            const cx = (hash3(i, 1, 31) - 0.5) * 80, cz = -70 + hash3(i, 2, 31) * 30;
            if (NODES.some((n) => Math.hypot(n.x - cx, n.z - cz) < 6)) continue;
            const ang = Math.round(hash3(i, 3, 31) * 4) * Math.PI / 4;
            for (let k = -4; k <= 4; k++) rows.push({ x: cx + Math.cos(ang) * k * 0.5, z: cz + Math.sin(ang) * k * 0.5, ang, f: i });
        }
        const geo = new THREE.BoxGeometry(3.4, 0.2, 0.26);
        this.wheat = new THREE.InstancedMesh(geo, mat(0xffffff), rows.length);
        const o = new THREE.Object3D();
        rows.forEach((r, k) => { o.position.set(r.x, heightAt(r.x, r.z) + 0.12, r.z); o.rotation.y = -r.ang + Math.PI / 2; o.updateMatrix(); this.wheat.setMatrixAt(k, o.matrix); });
        this.wheat.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(rows.length * 3), 3);
        this.wheatRows = rows.map((r) => ({ ...r, ch: 1 }));
        this.wheat.receiveShadow = true;
        this.scene.add(this.wheat);
        const ricks = [];
        for (let i = 0; i < 26; i++) {
            const x = (hash3(i, 5, 41) - 0.5) * 90, z = -72 + hash3(i, 6, 41) * 34;
            if (NODES.some((n) => Math.hypot(n.x - x, n.z - z) < 4)) continue;
            ricks.push({ x, z, ch: 1 });
        }
        const rg = new THREE.CylinderGeometry(0.1, 0.9, 1.4, 8); rg.translate(0, 0.7, 0);
        this.ricks = new THREE.InstancedMesh(rg, mat(0xffffff), ricks.length);
        ricks.forEach((r, k) => { o.position.set(r.x, heightAt(r.x, r.z), r.z); o.rotation.set(0, 0, 0); o.updateMatrix(); this.ricks.setMatrixAt(k, o.matrix); });
        this.ricks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(ricks.length * 3), 3);
        this.rickList = ricks;
        this.ricks.castShadow = true;
        this.scene.add(this.ricks);
    }

    _paths() {
        const dots = [];
        const seen = new Set();
        for (const n of NODES) for (const l of n.links) {
            const key = [n.id, l].sort().join('|');
            if (seen.has(key)) continue;
            seen.add(key);
            const m = NODE[l];
            const len = Math.hypot(m.x - n.x, m.z - n.z);
            for (let s = 1.6; s < len - 1.6; s += 1.1) {
                const t = s / len, x = lerp(n.x, m.x, t) + Math.sin(t * Math.PI) * 0.6, z = lerp(n.z, m.z, t);
                dots.push({ x, z, ch: Math.max(n.ch, m.ch) });
            }
        }
        const geo = new THREE.CylinderGeometry(0.22, 0.22, 0.08, 8);
        this.dotMesh = new THREE.InstancedMesh(geo, mat(0xf2e2b8, { roughness: 0.7 }), dots.length);
        const o = new THREE.Object3D();
        dots.forEach((d, k) => { o.position.set(d.x, Math.max(heightAt(d.x, d.z), SEA) + 0.08, d.z); o.updateMatrix(); this.dotMesh.setMatrixAt(k, o.matrix); });
        this.dotMesh.receiveShadow = true;
        this.scene.add(this.dotMesh);
    }

    _nodes() {
        for (const n of NODES) {
            const g = new THREE.Group();
            const y = Math.max(heightAt(n.x, n.z), SEA + 0.05);
            g.position.set(n.x, y, n.z);
            const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, 0.25, 20), mat(0xd8c9a6));
            disc.position.y = 0.1; disc.receiveShadow = true;
            const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.06, 6, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.5, 0.9), toneMapped: false }));
            ring.rotation.x = -Math.PI / 2; ring.position.y = 0.25; ring.visible = false;
            g.add(disc, ring);
            g.userData.ring = ring;
            if (n.type === 'battle') g.add(banner(n.optional ? 0x6a9a4a : 0xa83a2a)).position.x = 0.9;
            else if (n.type === 'boss') g.add(crystal(n.final ? 0x9fb8ff : 0x8a4ab8));
            else if (n.type === 'camp') { const c = campfire(); g.add(c); g.userData.fire = c.userData.fire; }
            else if (n.type === 'village') {
                const houses = [];
                const k = n.village === 'saltmere' ? 7 : 4;
                for (let i = 0; i < k; i++) {
                    const a = (i / k) * Math.PI * 2 + 0.4, r = 2.6 + (i % 2) * 0.9;
                    const h = cottage(n.village === 'saltmere' || n.village === 'gullhaven' ? 0xf4f1ea : 0xe0d2b6, n.village === 'saltmere' ? 0x4a5a6a : 0x8a4a3a);
                    h.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
                    h.rotation.y = -a + Math.PI / 2;
                    h.scale.setScalar(0.85 + hash3(i, 9, n.x | 0) * 0.3);
                    g.add(h);
                    houses.push(h);
                }
                this.villageHouses[n.id] = houses;
            }
            this.scene.add(g);
            this.nodeObjs[n.id] = g;
        }
    }

    _landmarks() {
        const place = (kind, x, z, s = 1, ry = 0) => {
            const l = landmark(kind);
            l.position.set(x, Math.max(heightAt(x, z), SEA), z);
            l.scale.setScalar(s); l.rotation.y = ry;
            this.scene.add(l);
            return l;
        };
        place('citadel', 0, -97, 1.1);
        this.windmill = place('windmill', -26, -50, 1);
        place('lock', 8, -10, 1, 0.6);
        place('abbey', 11, 4, 0.9, -0.3);
        this.oak = place('oak', 6, 52.5, 1);
        place('observatory', 23, 63, 1);
        this.lighthouse = place('lighthouse', 30, 99, 1.1);
    }

    _particles() {
        // ash in the air ahead, motes of colour behind: a slow drift around the party
        const n = 260;
        const geo = new THREE.BufferGeometry();
        const p = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { p[i * 3] = (hash3(i, 1, 5) - 0.5) * 60; p[i * 3 + 1] = hash3(i, 2, 5) * 14; p[i * 3 + 2] = (hash3(i, 3, 5) - 0.5) * 60; }
        geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
        this.motes = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xd8d4cc, size: 0.22, transparent: true, opacity: 0.7, depthWrite: false }));
        this.scene.add(this.motes);
    }

    // ------------------------------------------------------------ state from G
    /** How restored each chapter's land is: 1 behind Corwen, partial where he walks, grey ahead. */
    _restoreLevels(G) {
        const out = [];
        for (let c = 0; c < 8; c++) {
            if (G.mode === 'end' || c < G.ch) out.push(1);
            else if (c === G.ch) {
                const nodes = NODES.filter((n) => n.ch === c);
                const done = nodes.filter((n) => G.cleared[n.id] || (n.type !== 'battle' && n.type !== 'boss' && G.visited[n.id])).length;
                out.push(0.38 + 0.45 * done / nodes.length);
            } else out.push(0.06);
        }
        // Saltmere's own colour waits for the very end
        if (G.mode !== 'end' && !G.cleared.g_lighthouse) out[7] = Math.min(out[7], 0.3);
        return out;
    }

    sync(G, force = false) {
        const lv = this._restoreLevels(G);
        const changed = force || lv.some((v, i) => Math.abs(v - this.restored[i]) > 1e-3);
        if (changed) {
            this.restored = lv;
            const col = this.terrain.geometry.attributes.color;
            for (let i = 0; i < col.count; i++) {
                const t = lv[this.vch[i]];
                col.setXYZ(i, lerp(this.grey[i * 3], this.full[i * 3], t), lerp(this.grey[i * 3 + 1], this.full[i * 3 + 1], t), lerp(this.grey[i * 3 + 2], this.full[i * 3 + 2], t));
            }
            col.needsUpdate = true;
            const tint = (list, mesh, base) => {
                const c = new THREE.Color();
                list.forEach((t, k) => {
                    const r = lv[t.ch];
                    const full = new THREE.Color(base(t));
                    const g = full.r * 0.3 + full.g * 0.59 + full.b * 0.11;
                    c.setRGB(lerp(g, full.r, r), lerp(g, full.g, r), lerp(g, full.b, r));
                    mesh.setColorAt(k, c);
                });
                mesh.instanceColor.needsUpdate = true;
            };
            tint(this.pines, this.pineMesh, (t) => t.ch === 5 ? 0x3a5a48 : 0x2f5a2a);
            tint(this.rounds, this.roundMesh, (t) => t.ch === 4 ? 0x3d6a28 : t.ch === 1 ? 0x8a8a3a : 0x5a8a3a);
            tint(this.allTrees, this.trunkMesh, () => 0x5a4330);
            tint(this.wheatRows, this.wheat, (r) => [0xd9b45a, 0xc8a04a, 0xb8963e, 0xa8b04a][r.f % 4]);
            tint(this.rickList, this.ricks, () => 0xc9a656);
            // the sea is grey until the Grey Tide is restored
            const seaOk = G.cleared.f_greytide || G.mode === 'end';
            this.waterMat.color.set(seaOk ? 0x2f86b0 : 0x6f7f86);
            const sky = CHAPTERS[Math.min(7, G.ch)].sky;
            this.scene.fog.color.set(sky).lerp(new THREE.Color(0xe6d3b5), 0.4);
        }
        // villages light their windows as they are restored
        for (const [nid, houses] of Object.entries(this.villageHouses)) {
            const v = NODE[nid].village;
            const done = Object.keys(G.villages[v] || {}).length;
            houses.forEach((h, i) => { h.userData.window.material.emissiveIntensity = i < Math.ceil(done * houses.length / 3) ? 2.2 : 0; });
        }
        // node markers: cleared battles lower their banners
        for (const n of NODES) {
            const g = this.nodeObjs[n.id];
            g.userData.ring.visible = n.id === G.node;
            g.traverse((o) => { if (o.userData?.flag) o.visible = !G.cleared[n.id]; });
        }
        if (this.lighthouse) this.lighthouse.userData.lamp.material.emissiveIntensity = G.cleared.g_lighthouse ? 4 : 0.1;
        this._syncParty(G);
    }

    _syncParty(G) {
        const want = ['corwen', ...G.joined];
        if (this.party.length !== want.length || this.party.some((p, i) => p.kind !== want[i])) {
            for (const p of this.party) this.scene.remove(p.obj);
            const at = NODE[G.node];
            this.party = want.map((k, i) => {
                const obj = this.models.make(k);
                obj.scale.setScalar(1.7);
                const y = heightAt(at.x, at.z);
                obj.position.set(at.x - i * 0.9, y, at.z - i * 0.9);
                this.scene.add(obj);
                return { kind: k, obj, trail: [] };
            });
            this.leaderPos = new THREE.Vector3(at.x, 0, at.z);
            this.history = [];
        }
    }

    /** Walk the party from one node to another; resolves when they arrive. */
    walk(fromId, toId) {
        const a = NODE[fromId], b = NODE[toId];
        this.path = [];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        for (let s = 0; s <= 1.0001; s += 1 / 24) this.path.push(new THREE.Vector3(lerp(a.x, b.x, s) + Math.sin(s * Math.PI) * 0.6, 0, lerp(a.z, b.z, s)));
        this.walkT = 0;
        this.walkDur = clamp(len / 9, 0.7, 2.2);
        this.walking = true;
        return new Promise((res) => { this._walkDone = res; });
    }

    /** Snap the party to a node (after a load or a retreat). */
    place(id) {
        const n = NODE[id];
        this.leaderPos = new THREE.Vector3(n.x, 0, n.z);
        this.history = [];
        this.party.forEach((p, i) => p.obj.position.set(n.x - i * 0.9, heightAt(n.x - i * 0.9, n.z - i * 0.9), n.z - i * 0.9));
        this.walking = false;
    }

    frame(dt, G) {
        this.time += dt;
        if (this.walking) {
            this.walkT = Math.min(1, this.walkT + dt / this.walkDur);
            const f = this.walkT * (this.path.length - 1);
            const i = Math.min(this.path.length - 2, Math.floor(f));
            this.leaderPos.lerpVectors(this.path[i], this.path[i + 1], f - i);
            if (this.walkT >= 1) { this.walking = false; this._walkDone?.(); }
        }
        // followers trail the leader along the road
        if (!this.history.length || this.history[0].distanceTo(this.leaderPos) > 0.12) this.history.unshift(this.leaderPos.clone());
        if (this.history.length > 200) this.history.length = 200;
        this.party.forEach((p, k) => {
            const target = this.history[Math.min(this.history.length - 1, k * 10)] || this.leaderPos;
            const o = p.obj;
            const prev = o.position.clone();
            o.position.x += (target.x - o.position.x) * Math.min(1, dt * 10);
            o.position.z += (target.z - o.position.z) * Math.min(1, dt * 10);
            const moving = prev.distanceTo(o.position) > 0.002;
            const hop = moving ? Math.abs(Math.sin(this.time * 11 + k)) * 0.22 : 0;
            o.position.y = Math.max(heightAt(o.position.x, o.position.z), SEA) + hop;
            if (moving) o.rotation.y = Math.atan2(o.position.x - prev.x, o.position.z - prev.z);
            o.rotation.z = moving ? Math.sin(this.time * 11 + k) * 0.06 : 0;
        });
        // camera: high, long lens, easing after the party
        const L = this.leaderPos || new THREE.Vector3();
        const want = new THREE.Vector3(L.x + 6, 46, L.z - 44);
        this.camPos.lerp(want, Math.min(1, dt * 2.2));
        this.lookAt.lerp(new THREE.Vector3(L.x, 0, L.z + 2), Math.min(1, dt * 2.6));
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(this.lookAt);
        // the sun's shadow box follows the party
        this.sun.position.set(L.x - 30, 60, L.z - 20);
        this.sun.target.position.set(L.x, 0, L.z);
        // life
        for (const g of Object.values(this.nodeObjs)) {
            if (g.userData.fire) g.userData.fire.scale.set(1 + Math.sin(this.time * 13) * 0.08, 1 + Math.sin(this.time * 17) * 0.15, 1);
            if (g.userData.ring.visible) g.userData.ring.material.color.setRGB(1.6 + Math.sin(this.time * 3) * 0.4, 1.35, 0.8);
            g.traverse((o) => { if (o.userData?.flag) o.rotation.y = Math.sin(this.time * 2 + g.position.x) * 0.3; });
        }
        if (this.windmill) this.windmill.userData.blades.rotation.z += dt * (this.restored[1] > 0.9 ? 0.8 : 0.05);
        const mp = this.motes.geometry.attributes.position;
        for (let i = 0; i < mp.count; i++) {
            let y = mp.getY(i) + dt * 0.25;
            if (y > 14) y = 0;
            mp.setY(i, y);
        }
        mp.needsUpdate = true;
        this.motes.position.set(L.x, Math.max(0, heightAt(L.x, L.z)), L.z);
        const r = this.restored[Math.min(7, G?.ch ?? 0)] ?? 0;
        this.motes.material.color.setRGB(lerp(0.75, 1.0, r), lerp(0.74, 0.86, r), lerp(0.72, 0.55, r));
        this.water.position.y = SEA - 0.2 + Math.sin(this.time * 0.8) * 0.05;
    }

    /** Screen position of a node (for labels), or null when behind the camera. */
    project(x, y, z, w, h) {
        const v = new THREE.Vector3(x, y, z).project(this.camera);
        if (v.z > 1) return null;
        return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h };
    }

    nodeAt(clientX, clientY, w, h) {
        let best = null, bd = 40;
        for (const n of NODES) {
            const p = this.project(n.x, heightAt(n.x, n.z) + 0.5, n.z, w, h);
            if (!p) continue;
            const d = Math.hypot(p.x - clientX, p.y - clientY);
            if (d < bd) { bd = d; best = n.id; }
        }
        return best;
    }
}
