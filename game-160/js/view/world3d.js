// The overworld in three.js: terrain, water, trees, rocks, grass, landmarks and forage nodes. Built once per world.
import * as THREE from 'three';
import { BIOME, hAt, groundAt } from '../sim/world.js';
import { ITEMS } from '../sim/data/items.js';
import { makeRng } from '../rng.js';
import * as K from './look.js';

const COL = {
    [BIOME.GLADE]: 0x8ec35c, [BIOME.FOREST]: 0x5e9744, [BIOME.DEEP]: 0x416f38, [BIOME.RIVER]: 0x6f7f5a,
    [BIOME.BEACH]: 0xe4d4a4, [BIOME.SEA]: 0xc2b48c, [BIOME.HILLS]: 0x9a9c6a,
};
const DIRT = new THREE.Color(0xb89566), ROCK = new THREE.Color(0x8c8a80), WETSAND = new THREE.Color(0xb8a87e), MUD = new THREE.Color(0x6a7048);

/** Shared ripple texture for water (a canvas, no files). */
let _ripple = null;
export function rippleTexture() {
    if (_ripple) return _ripple;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 70; i++) {
        const px = Math.random() * 128, py = Math.random() * 128, r = 4 + Math.random() * 14;
        x.strokeStyle = `rgba(160,200,220,${0.25 + Math.random() * 0.3})`;
        x.lineWidth = 1 + Math.random() * 1.5;
        for (const [ox, oy] of [[0, 0], [128, 0], [-128, 0], [0, 128], [0, -128]]) { x.beginPath(); x.ellipse(px + ox, py + oy, r, r * 0.35, 0, 0, Math.PI * 2); x.stroke(); }
    }
    _ripple = new THREE.CanvasTexture(c);
    _ripple.wrapS = _ripple.wrapT = THREE.RepeatWrapping;
    _ripple.colorSpace = THREE.SRGBColorSpace;
    return _ripple;
}

/** Leaves sway in the wind and fade out right in front of the camera, so trees never hide you. */
export function foliageMaterial(uniforms, opts = {}) {
    const { upLit = false, still = false, ...matOpts } = opts;
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...matOpts });
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = uniforms.uTime;
        sh.uniforms.uFade = uniforms.uFade;
        sh.vertexShader = 'uniform float uTime;\nvarying float vCamD;\n' + sh.vertexShader
            .replace('#include <begin_vertex>', `#include <begin_vertex>
              #ifdef USE_INSTANCING
                float ph = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23;
              #else
                float ph = 0.0;
              #endif
              float sway = max(0.0, position.y - 1.2) * ${still ? '0.0' : '0.035'};
              transformed.x += sin(uTime * 1.3 + ph) * sway;
              transformed.z += cos(uTime * 1.1 + ph * 1.3) * sway * 0.6;`)
            .replace('#include <project_vertex>', '#include <project_vertex>\n vCamD = -mvPosition.z;');
        sh.fragmentShader = 'uniform float uFade;\nvarying float vCamD;\n' + sh.fragmentShader
            .replace('void main() {', `void main() {
              if (uFade > 0.0 && vCamD < uFade) {
                float d = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
                if (d > (vCamD - uFade * 0.35) / (uFade * 0.65)) discard;
              }`);
        // grass: the back of a double-sided blade would flip its up-normal and go black
        if (upLit) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    };
    m.customProgramCacheKey = () => `fol${upLit}${still}`;
    return m;
}

export function buildOverworld(W, uniforms, { shadows = false } = {}) {
    const root = new THREE.Group();
    root.name = 'overworld';
    const N = W.n, NV = N + 1, CELL = W.cell;
    const rng = makeRng(W.seed ^ 0xbeef);

    // ---------------------------------------------------------- terrain
    {
        const pos = new Float32Array(NV * NV * 3), col = new Float32Array(NV * NV * 3);
        const c = new THREE.Color(), base = new THREE.Color();
        const cellAt = (i, j) => Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i));
        for (let j = 0; j < NV; j++) {
            for (let i = 0; i < NV; i++) {
                const v = j * NV + i, h = W.H[v];
                pos[v * 3] = i * CELL; pos[v * 3 + 1] = h; pos[v * 3 + 2] = j * CELL;
                // blend the four cells around the vertex
                let r = 0, g = 0, b = 0, path = 0;
                for (const [di, dj] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
                    const k = cellAt(i + di, j + dj);
                    base.set(COL[W.B[k]]);
                    r += base.r; g += base.g; b += base.b;
                    path += W.PATH[k] ? 1 : 0;
                }
                c.setRGB(r / 4, g / 4, b / 4);
                const k = cellAt(i, j);
                // slope → rock on the hills and the northern rise
                const sl = Math.abs(h - W.H[Math.min(NV * NV - 1, v + 1)]) + Math.abs(h - W.H[Math.min(NV * NV - 1, v + NV)]);
                if (W.B[k] !== BIOME.BEACH && W.B[k] !== BIOME.SEA) c.lerp(ROCK, Math.min(1, Math.max(0, (sl - 1.1) * 0.8)));
                if (W.B[k] === BIOME.BEACH && h < 0.8) c.lerp(WETSAND, Math.min(1, (0.8 - h) * 1.2));
                if (W.RD[k] < W.RW[k] + 2.5 && W.B[k] !== BIOME.BEACH) c.lerp(MUD, 0.45);
                if (path) c.lerp(DIRT, path === 4 ? 0.85 : path * 0.18);
                const n = (Math.sin(i * 1.7 + j * 0.3) * Math.cos(j * 1.3 - i * 0.2)) * 0.05 + (rng() - 0.5) * 0.05;
                col[v * 3] = c.r * (1 + n); col[v * 3 + 1] = c.g * (1 + n); col[v * 3 + 2] = c.b * (1 + n);
            }
        }
        const idx = new Uint32Array(N * N * 6);
        let t = 0;
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
            const a = j * NV + i, b = a + 1, c2 = a + NV, d = c2 + 1;
            idx[t++] = a; idx[t++] = c2; idx[t++] = b; idx[t++] = b; idx[t++] = c2; idx[t++] = d;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        geo.setIndex(new THREE.BufferAttribute(idx, 1));
        geo.computeVertexNormals();
        const terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
        terrain.receiveShadow = shadows;
        terrain.name = 'terrain';
        root.add(terrain);
        // a far ring of land and hills beyond the edge of the map, so the world never ends in a cliff
        const ring = new THREE.Mesh(new THREE.RingGeometry(W.size * 0.72, W.size * 3, 48, 1), new THREE.MeshLambertMaterial({ color: 0x4e7a3e }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(W.size / 2, 3.5, W.size / 2);
        root.add(ring);
        const hills = new THREE.InstancedMesh(K.merge([K.part(K.cone(1, 1, 7), 0x4a6e40, { y: 0.5, jitter: 0.15 })]), new THREE.MeshLambertMaterial({ vertexColors: true }), 44);
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
        for (let i = 0; i < 44; i++) {
            const a = (i / 44) * Math.PI * 2;
            if (Math.sin(a) > 0.55) { s.set(0, 0, 0); } else s.set(60 + rng() * 50, 30 + rng() * 40, 60 + rng() * 50);
            p.set(W.size / 2 + Math.cos(a) * W.size * 0.95, 0, W.size / 2 + Math.sin(a) * W.size * 0.95);
            m.compose(p, q, s); hills.setMatrixAt(i, m);
        }
        root.add(hills);
    }

    // ---------------------------------------------------------- water
    const tex = rippleTexture();
    const seaTex = tex.clone(); seaTex.needsUpdate = true; seaTex.repeat.set(60, 60);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(W.size * 5, W.size * 5), new THREE.MeshLambertMaterial({ color: 0x3f93b0, map: seaTex, transparent: true, opacity: 0.82 }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(W.size / 2, 0, W.size / 2);
    sea.name = 'sea';
    root.add(sea);
    const riverTex = tex.clone(); riverTex.needsUpdate = true; riverTex.repeat.set(1, 1);
    {
        const R = W.river, pos = [], uv = [], idx = [];
        let along = 0;
        for (let i = 0; i < R.length; i++) {
            const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)];
            let nx = -(b.z - a.z), nz = b.x - a.x; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
            if (i) along += Math.hypot(R[i].x - R[i - 1].x, R[i].z - R[i - 1].z);
            const w = R[i].w + 1.2, y = R[i].level - 0.08;
            pos.push(R[i].x - nx * w, y, R[i].z - nz * w, R[i].x + nx * w, y, R[i].z + nz * w);
            uv.push(0, along / 8, 1, along / 8);
            if (i) { const o = (i - 1) * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        const river = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x4aa0b8, map: riverTex, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
        river.name = 'river';
        root.add(river);
    }

    // ---------------------------------------------------------- trees, rocks, logs, grass, flowers
    const leaves = foliageMaterial(uniforms);
    const plain = new THREE.MeshLambertMaterial({ vertexColors: true });
    const inst = (geo, mat, list, place, castShadow = shadows) => {
        if (!list.length) return null;
        const im = new THREE.InstancedMesh(geo, mat, list.length);
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler(), c = new THREE.Color();
        list.forEach((o, i) => {
            const r = place(o, p, e, s, c);
            q.setFromEuler(e);
            m.compose(p, q, s);
            im.setMatrixAt(i, m);
            if (r) im.setColorAt(i, c);
        });
        im.castShadow = castShadow;
        im.computeBoundingSphere();
        root.add(im);
        return im;
    };
    const kinds = {};
    for (const t of W.trees) (kinds[t.kind] ||= []).push(t);
    for (const [kind, list] of Object.entries(kinds)) {
        inst(K.treeGeometry(kind), leaves, list, (t, p, e, s, c) => {
            p.set(t.x, hAt(W, t.x, t.z) - 0.1, t.z); e.set(0, t.rot, 0); s.setScalar(t.s);
            c.setHSL(0, 0, 0.85 + ((t.rot * 7) % 1) * 0.3); return true;
        });
    }
    const rocks = { stone: [], beach: [] };
    for (const r of W.rocks) rocks[r.kind].push(r);
    for (const [kind, list] of Object.entries(rocks)) inst(K.rockGeometry(kind), plain, list, (r, p, e, s) => { p.set(r.x, hAt(W, r.x, r.z) - 0.15, r.z); e.set(0, r.rot, 0); s.set(r.s * 1.2, r.s, r.s); });
    inst(K.logGeometry(), plain, W.logs, (l, p, e) => { p.set(l.x, hAt(W, l.x, l.z), l.z); e.set(0, l.rot, 0); });
    // grass and wildflowers, scattered over the green biomes
    const grass = [], flowers = [];
    for (let n = 0; n < 16000 && grass.length < 9000; n++) {
        const x = 6 + rng() * (W.size - 12), z = 6 + rng() * (W.size - 12);
        const k = Math.floor(z / CELL) * N + Math.floor(x / CELL);
        const b = W.B[k];
        if (!W.WALK[k] || W.PATH[k] || b === BIOME.BEACH || b === BIOME.SEA || b === BIOME.RIVER) continue;
        if (Math.hypot(x - W.L.tower.x, z - W.L.tower.z) < 14) continue;
        grass.push({ x, z, r: rng() * 6, s: 0.7 + rng() * 0.7, b });
        if ((b === BIOME.GLADE && rng() < 0.3) || rng() < 0.04) flowers.push({ x: x + 0.4, z: z + 0.3, r: rng(), h: rng() });
    }
    const grassMat = foliageMaterial(uniforms, { side: THREE.DoubleSide, upLit: true });
    inst(K.grassGeometry(), grassMat, grass, (g, p, e, s, c) => {
        p.set(g.x, hAt(W, g.x, g.z), g.z); e.set(0, g.r, 0); s.setScalar(g.s);
        c.set(g.b === BIOME.HILLS ? 0xb8b070 : g.b === BIOME.DEEP ? 0x7a9a6a : 0xffffff); return true;
    }, false);
    const FLOWER = [0xf4e04a, 0xf08ab0, 0xffffff, 0xb08af0, 0xf0a040, 0x8ac8f8];
    inst(K.flowerGeometry(), plain, flowers, (f, p, e, s, c) => { p.set(f.x, hAt(W, f.x, f.z), f.z); e.set(0, f.r * 6, 0); s.setScalar(0.8 + f.h * 0.5); c.set(FLOWER[Math.floor(f.h * FLOWER.length)]); return true; }, false);

    // ---------------------------------------------------------- landmarks
    const L = W.L;
    const add = (geo, x, z, { rot = 0, s = 1, y = null, mat = plain, cast = shadows } = {}) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y ?? groundAt(W, 'over', x, z), z);
        m.rotation.y = rot; m.scale.setScalar(s);
        m.castShadow = cast; m.receiveShadow = false;
        root.add(m);
        return m;
    };
    // the tower and its yard
    const tower = add(K.towerGeometry(), L.tower.x, L.tower.z, { y: hAt(W, L.tower.x, L.tower.z) - 0.4 });
    const winMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x504840 });
    const windows = new THREE.Mesh(K.windowsGeometry(), winMat);
    tower.add(windows);
    const yard = new THREE.Mesh(new THREE.CircleGeometry(13, 28), new THREE.MeshLambertMaterial({ color: 0xd8c49a }));
    yard.rotation.x = -Math.PI / 2;
    yard.position.set(L.tower.x, hAt(W, L.tower.x, L.tower.z) + 0.06, L.tower.z + 6);
    yard.receiveShadow = shadows;
    root.add(yard);
    const st = W.stations;
    add(K.boardGeometry(), st.board.x, st.board.z, { rot: 0.15 });
    add(K.chestGeometry(), st.chest.x, st.chest.z, { rot: -0.2 });
    add(K.mortarGeometry(), st.mortar.x, st.mortar.z, { rot: 0.5 });
    // the great oak, Pip's garden, the stall, the stones
    add(K.greatOakGeometry(), L.oak.x, L.oak.z - 3.5, { mat: leaves });
    add(K.gnomeHouseGeometry(), L.garden.x + 4, L.garden.z - 4, { rot: 0.4 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) add(K.cropGeometry(), L.garden.x - 4 + j * 1.1, L.garden.z + 1.5 + i * 1.2, { rot: i + j, cast: false });
    for (let i = 0; i < 5; i++) add(K.fenceGeometry(), L.garden.x - 5 + i * 2, L.garden.z + 6.6, { cast: false });
    add(K.stallGeometry(), L.stall.x, L.stall.z, { rot: Math.atan2(L.mouth.x - L.stall.x, L.mouth.z - L.stall.z) + Math.PI / 2 });
    const sg = K.stoneGeometry();
    for (const s2 of W.stones) { const m = add(sg, s2.x, s2.z, { rot: s2.rot }); m.scale.set(1, s2.h, 1); }
    // the cave mouth: a dark arch in the hillside
    {
        const g = new THREE.Group();
        const arch = new THREE.Mesh(K.merge([
            K.part(new THREE.TorusGeometry(2.4, 0.9, 6, 12, Math.PI), 0x6a665e, { y: 0, jitter: 0.15 }),
            K.part(K.box(1.6, 1.4, 1.6), 0x6a665e, { x: -2.6, y: 0.2, jitter: 0.15 }),
            K.part(K.box(1.6, 1.4, 1.6), 0x6a665e, { x: 2.6, y: 0.2, jitter: 0.15 }),
        ]), plain);
        const hole = new THREE.Mesh(new THREE.CircleGeometry(2.1, 16, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x07060a }));
        hole.position.z = -0.2;
        g.add(arch, hole);
        g.position.set(L.mouth.x, hAt(W, L.mouth.x, L.mouth.z) - 0.2, L.mouth.z - 1.4);
        root.add(g);
    }
    // bridges
    for (const br of W.bridges) {
        const len = Math.hypot(br.x2 - br.x1, br.z2 - br.z1), ang = Math.atan2(br.x2 - br.x1, br.z2 - br.z1);
        const segs = 12, parts = [];
        for (let i = 0; i < segs; i++) {
            const t = (i + 0.5) / segs, y = Math.sin(t * Math.PI) * 0.6;
            parts.push(K.part(K.box(br.w + 0.2, 0.18, len / segs + 0.05), i % 2 ? 0x8a6a48 : 0x9a7854, { y: y - 0.09, z: (t - 0.5) * len, rx: -Math.cos(t * Math.PI) * 0.15 }));
            if (i % 3 === 0) for (const sx of [-1, 1]) parts.push(K.part(K.box(0.14, 0.9, 0.14), 0x6a4a30, { x: sx * (br.w / 2 + 0.05), y: y + 0.4, z: (t - 0.5) * len }));
        }
        for (const sx of [-1, 1]) parts.push(K.part(K.box(0.1, 0.1, len), 0x7a5a3a, { x: sx * (br.w / 2 + 0.05), y: 1.0, z: 0 }));
        const m = new THREE.Mesh(K.merge(parts), plain);
        m.position.set((br.x1 + br.x2) / 2, br.y, (br.z1 + br.z2) / 2);
        m.rotation.y = ang;
        m.castShadow = shadows;
        root.add(m);
    }
    // signposts: an arrow-shaped plank pointing along the path to the place, lettered on both faces so it reads
    // the right way round from either side (one double-sided plane showed mirrored text from behind)
    const signs = [];
    const plank = (() => {
        const sh = new THREE.Shape();
        sh.moveTo(-1.15, 0); sh.lineTo(-0.88, 0.29); sh.lineTo(1.1, 0.29); sh.lineTo(1.1, -0.29); sh.lineTo(-0.88, -0.29); sh.closePath();
        const g = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false });
        g.translate(0, 0, -0.035);
        return g;
    })();
    const plankMat = new THREE.MeshLambertMaterial({ color: 0x8a6a48 });
    for (const s of W.signs) {
        const m = add(K.signGeometry(), s.x, s.z);
        const c = document.createElement('canvas'); c.width = 256; c.height = 64;
        const x = c.getContext('2d');
        x.strokeStyle = '#5a3e28'; x.lineWidth = 4; x.strokeRect(4, 6, 248, 52);
        x.font = 'bold 27px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.lineWidth = 5; x.lineJoin = 'round'; x.strokeStyle = '#3a2614'; x.strokeText(s.label, 128, 34, 232);
        x.fillStyle = '#fff8e6'; x.fillText(s.label, 128, 34, 232);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
        const textMat = new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false });
        // local -x is the way to the place: s.ang is the walking direction, and the board turns by ang + 90°
        const board = new THREE.Group();
        board.position.y = 1.85;
        board.rotation.y = s.ang + Math.PI / 2;
        // fixed to the post by its tail, like a fingerpost, so the post never crosses the name
        const TAIL = -1.0;
        const wood = new THREE.Mesh(plank, plankMat);
        wood.position.x = TAIL;
        wood.castShadow = shadows;
        board.add(wood);
        for (const side of [1, -1]) {
            const face = new THREE.Mesh(new THREE.PlaneGeometry(1.84, 0.46), textMat);
            face.position.set(TAIL + 0.08, 0, side * 0.04);
            if (side < 0) face.rotation.y = Math.PI;
            face.userData.signText = s.label;
            board.add(face);
        }
        m.add(board);
        signs.push(board);
    }

    // ---------------------------------------------------------- forage nodes: one instanced mesh per item
    const nodes = buildNodes(W, 'over', root, plain);
    return { root, sea, seaTex, riverTex, windows, winMat, nodes, leaves, uniforms, signs };
}

/** Instanced forage nodes for one zone. Each node can be shown or hidden by scaling its instance. */
export function buildNodes(W, zone, parent, mat) {
    const by = {};
    for (const n of W.nodes) if (n.zone === zone) (by[n.item] ||= []).push(n);
    const meshes = {}, slot = {};
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (const [item, list] of Object.entries(by)) {
        const it = ITEMS[item];
        const mm = it.glow ? new THREE.MeshLambertMaterial({ vertexColors: true, emissive: it.glow, emissiveIntensity: 0.55 }) : mat;
        const im = new THREE.InstancedMesh(K.itemGeometry(item), mm, list.length);
        list.forEach((n, i) => {
            const y = zone === 'over' ? groundAt(W, 'over', n.x, n.z) : 0;
            q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (n.id * 2.39996) % 6.28);
            p.set(n.x, y + (item === 'wispmote' ? 0.4 : 0), n.z);
            s.setScalar(1.25);
            m.compose(p, q, s);
            im.setMatrixAt(i, m);
            slot[n.id] = { im, i, matrix: m.clone() };
        });
        im.frustumCulled = false;
        im.name = 'nodes:' + item;
        parent.add(im);
        meshes[item] = im;
    }
    return { meshes, slot, shown: {} };
}
