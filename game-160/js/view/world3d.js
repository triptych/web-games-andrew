// The overworld in three.js: terrain, water, trees, rocks, grass, landmarks and forage nodes. Built once per world.
import * as THREE from 'three';
import { BIOME, hAt, groundAt } from '../sim/world.js';
import { ITEMS } from '../sim/data/items.js';
import { makeRng } from '../rng.js';
import * as K from './look.js';

import { paintMaterial, terrainMaterial } from './paint.js';

// the ground's tint by biome (a multiplier on the painted layers, linear) and which painted layer it leans to
const TINT = {
    [BIOME.GLADE]: [1.0, 1.0, 0.95], [BIOME.FOREST]: [0.8, 0.87, 0.78], [BIOME.DEEP]: [0.66, 0.74, 0.62], [BIOME.RIVER]: [0.86, 0.9, 0.8],
    [BIOME.BEACH]: [1, 1, 1], [BIOME.SEA]: [0.84, 0.82, 0.78], [BIOME.HILLS]: [1.08, 1.0, 0.72],
};
const FOREST_FLOOR = { [BIOME.FOREST]: 0.22, [BIOME.DEEP]: 0.72 };
const SANDY = { [BIOME.BEACH]: 1, [BIOME.SEA]: 1 };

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

/** The old name for the swaying, fading material (caves use it); see paintMaterial. */
export function foliageMaterial(uniforms, { upLit = false, still = false, tex = null, ...rest } = {}) {
    return paintMaterial(uniforms, { sway: !still, fade: true, upLit, detail: tex, ...rest });
}

const TREE_NEAR = 40, GRASS_R = 30, GRASS_CELL = 3;

export function buildOverworld(W, uniforms, { shadows = false, tex = null } = {}) {
    const root = new THREE.Group();
    root.name = 'overworld';
    const N = W.n, NV = N + 1, CELL = W.cell;
    const rng = makeRng(W.seed ^ 0xbeef);
    const L = W.L, lite = !!tex?.cheap;
    const yard = { x: L.tower.x, z: L.tower.z + 6, r: 13 };

    // ---------------------------------------------------------- terrain
    {
        const pos = new Float32Array(NV * NV * 3), col = new Float32Array(NV * NV * 3), spl = new Float32Array(NV * NV * 4);
        // shade and leaf litter under every tree and rock, gathered on the vertex grid
        const shade = new Float32Array(NV * NV), litter = new Float32Array(NV * NV);
        const splash = (x, z, r, sh, li) => {
            const R = Math.ceil(r / CELL), ci = Math.round(x / CELL), cj = Math.round(z / CELL);
            for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
                const i = ci + di, j = cj + dj;
                if (i < 0 || j < 0 || i >= NV || j >= NV) continue;
                const f = 1 - Math.hypot(i * CELL - x, j * CELL - z) / r;
                if (f <= 0) continue;
                shade[j * NV + i] += f * sh; litter[j * NV + i] += f * li;
            }
        };
        for (const t of W.trees) splash(t.x, t.z, (t.kind === 'pine' ? 2.0 : 2.6) * t.s, 0.38, t.kind === 'pine' ? 0.45 : 0.3);
        for (const r of W.rocks) splash(r.x, r.z, 1.6 * r.s, 0.2, 0);
        const cellAt = (i, j) => Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i));
        for (let j = 0; j < NV; j++) {
            for (let i = 0; i < NV; i++) {
                const v = j * NV + i, h = W.H[v];
                pos[v * 3] = i * CELL; pos[v * 3 + 1] = h; pos[v * 3 + 2] = j * CELL;
                // blend the four cells around the vertex
                let r = 0, g = 0, b = 0, path = 0, forest = 0, sand = 0, mud = 0;
                for (const [di, dj] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
                    const k = cellAt(i + di, j + dj), bi = W.B[k], t = TINT[bi];
                    r += t[0] / 4; g += t[1] / 4; b += t[2] / 4;
                    path += W.PATH[k] ? 0.25 : 0;
                    forest += (FOREST_FLOOR[bi] || 0) / 4;
                    sand += (SANDY[bi] || 0) / 4;
                    if (W.RD[k] < W.RW[k] + 2.5 && bi !== BIOME.BEACH && bi !== BIOME.SEA) mud += 0.25;
                }
                const k = cellAt(i, j);
                // slope → rock on the hills and the northern rise
                const sl = Math.abs(h - W.H[Math.min(NV * NV - 1, v + 1)]) + Math.abs(h - W.H[Math.min(NV * NV - 1, v + NV)]);
                const rock = sand > 0.5 ? 0 : Math.min(1, Math.max(0, (sl - (W.B[k] === BIOME.HILLS ? 0.7 : 1.0)) * 0.9));
                // the yard round the tower is trodden earth, with a soft ragged rim
                const yd = Math.hypot(i * CELL - yard.x, j * CELL - yard.z);
                const yardW = Math.max(0, Math.min(1, (yard.r + 1 - yd) / 2.5));
                let dirt = Math.max(path, yardW, mud * 0.55);
                // a muddy bank is darker and greener than a path
                if (mud && !path) { r *= 0.82; g *= 0.85; b *= 0.72; }
                const sh = 1 - Math.min(0.42, shade[v]);
                const n = 1 + (Math.sin(i * 1.7 + j * 0.3) * Math.cos(j * 1.3 - i * 0.2)) * 0.04 + (rng() - 0.5) * 0.06;
                col[v * 3] = r * sh * n; col[v * 3 + 1] = g * sh * n; col[v * 3 + 2] = b * sh * n;
                spl[v * 4] = Math.min(1, forest + litter[v]) * (1 - sand);
                spl[v * 4 + 1] = dirt * (1 - sand * 0.7);
                spl[v * 4 + 2] = sand;
                spl[v * 4 + 3] = rock;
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
        geo.setAttribute('splat', new THREE.BufferAttribute(spl, 4));
        geo.setIndex(new THREE.BufferAttribute(idx, 1));
        geo.computeVertexNormals();
        const terrain = new THREE.Mesh(geo, tex ? terrainMaterial(tex, uniforms) : new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x8ec35c }));
        terrain.receiveShadow = shadows;
        terrain.name = 'terrain';
        root.add(terrain);
        // a far ring of land and hills beyond the edge of the map, so the world never ends in a cliff
        const ring = new THREE.Mesh(new THREE.RingGeometry(W.size * 0.72, W.size * 3, 48, 1), new THREE.MeshLambertMaterial({ color: 0x4e7a3e }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(W.size / 2, 3.5, W.size / 2);
        root.add(ring);
        const hills = new THREE.InstancedMesh(K.merge([K.part(K.cone(1, 1, 9), 0x4a6e40, { y: 0.5, jitter: 0.12, shade: 0.35 })]), paintMaterial(uniforms, { detail: tex }), 44);
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
        for (let i = 0; i < 44; i++) {
            const a = (i / 44) * Math.PI * 2;
            if (Math.sin(a) > 0.55) { s.set(0, 0, 0); } else s.set(60 + rng() * 50, 30 + rng() * 40, 60 + rng() * 50);
            p.set(W.size / 2 + Math.cos(a) * W.size * 0.95, 0, W.size / 2 + Math.sin(a) * W.size * 0.95);
            m.compose(p, q, s); hills.setMatrixAt(i, m);
        }
        root.add(hills);
    }

    // ---------------------------------------------------------- water: a little shine where the sun catches it
    const tex0 = rippleTexture();
    const seaTex = tex0.clone(); seaTex.needsUpdate = true; seaTex.repeat.set(60, 60);
    const water = (color, map, extra = {}) => new THREE.MeshPhongMaterial({ color, map, transparent: true, specular: 0x9ab8c8, shininess: 70, ...extra });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(W.size * 5, W.size * 5), water(0x3a8cae, seaTex, { opacity: 0.8 }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(W.size / 2, 0, W.size / 2);
    sea.name = 'sea';
    root.add(sea);
    const riverTex = tex0.clone(); riverTex.needsUpdate = true; riverTex.repeat.set(1, 1);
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
        const river = new THREE.Mesh(g, water(0x4296b0, riverTex, { opacity: 0.84, side: THREE.DoubleSide }));
        river.name = 'river';
        root.add(river);
    }

    // ---------------------------------------------------------- trees, rocks, logs, grass, flowers
    const leaves = paintMaterial(uniforms, { sway: true, fade: true, detail: tex });
    const plain = paintMaterial(uniforms, { detail: tex });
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
    // Trees come in two levels of detail: the plain shape for the whole valley, and a detailed one (more leaf
    // clumps, boughs, cut pine tiers) swapped in for the trees near the apprentice. lod(focus) keeps that ring current.
    const kinds = {};
    for (const t of W.trees) (kinds[t.kind] ||= []).push(t);
    const treeLod = [];
    for (const [kind, list] of Object.entries(kinds)) {
        const lo = inst(K.treeGeometry(kind, false), leaves, list, (t, p, e, s, c) => {
            p.set(t.x, hAt(W, t.x, t.z) - 0.1, t.z); e.set(0, t.rot, 0); s.setScalar(t.s);
            c.setHSL(0, 0, 0.85 + ((t.rot * 7) % 1) * 0.3); return true;
        });
        const cap = Math.min(list.length, 320);
        const hi = new THREE.InstancedMesh(K.treeGeometry(kind, true), leaves, cap);
        hi.count = 0; hi.castShadow = shadows; hi.frustumCulled = false; hi.name = 'trees-near:' + kind;
        hi.setColorAt(0, new THREE.Color(1, 1, 1));
        root.add(hi);
        const mats = list.map((_, i) => { const m = new THREE.Matrix4(); lo.getMatrixAt(i, m); return m; });
        const cols = list.map((_, i) => { const c = new THREE.Color(); lo.getColorAt(i, c); return c; });
        treeLod.push({ list, lo, hi, cap, mats, cols, hidden: [] });
    }
    const rocks = { stone: [], beach: [] };
    for (const r of W.rocks) rocks[r.kind].push(r);
    for (const [kind, list] of Object.entries(rocks)) {
        // two shapes of each, so a beach of them isn't all one stone
        for (const v of [0, 1]) inst(K.rockGeometry(kind, v), plain, list.filter((_, i) => i % 2 === v), (r, p, e, s) => { p.set(r.x, hAt(W, r.x, r.z) - 0.15, r.z); e.set(0, r.rot, 0); s.set(r.s * 1.2, r.s, r.s); });
    }
    inst(K.logGeometry(), plain, W.logs, (l, p, e) => { p.set(l.x, hAt(W, l.x, l.z), l.z); e.set(0, l.rot, 0); });

    // ground cover: ferns and toadstools under the trees, bushes on the edges, pebbles and fallen leaves
    const clear = (x, z, r) => {
        if (Math.hypot(x - yard.x, z - yard.z) < yard.r + 2) return false;
        for (const key of Object.keys(L)) if (Math.hypot(x - L[key].x, z - L[key].z) < 6) return false;
        for (const n of W.nodes) if (n.zone === 'over' && Math.abs(n.x - x) < r && Math.abs(n.z - z) < r) return false;
        return true;
    };
    const deco = { fern: [], bush: [], pebbles: [], leaves: [], toadstools: [] };
    for (let n = 0; n < 14000; n++) {
        const x = 6 + rng() * (W.size - 12), z = 6 + rng() * (W.size - 12), roll = rng();
        const k = Math.floor(z / CELL) * N + Math.floor(x / CELL), b = W.B[k];
        if (!W.WALK[k] || W.PATH[k] || b === BIOME.SEA) continue;
        let kind = null;
        if (b === BIOME.DEEP) kind = roll < 0.35 ? 'fern' : roll < 0.5 ? 'leaves' : roll < 0.56 ? 'toadstools' : roll < 0.62 ? 'bush' : null;
        else if (b === BIOME.FOREST) kind = roll < 0.16 ? 'fern' : roll < 0.26 ? 'leaves' : roll < 0.33 ? 'bush' : roll < 0.35 ? 'toadstools' : null;
        else if (b === BIOME.GLADE) kind = roll < 0.05 ? 'bush' : roll < 0.08 ? 'pebbles' : null;
        else if (b === BIOME.HILLS) kind = roll < 0.12 ? 'pebbles' : roll < 0.15 ? 'bush' : null;
        else if (b === BIOME.BEACH || b === BIOME.RIVER) kind = roll < 0.06 ? 'pebbles' : null;
        if (!kind || deco[kind].length > (kind === 'bush' ? 700 : 1400) || !clear(x, z, 1.6)) continue;
        deco[kind].push({ x, z, r: rng() * 6.28, s: 0.7 + rng() * 0.6 });
    }
    for (const [kind, list] of Object.entries(deco)) {
        inst(K.decoGeometry(kind), kind === 'fern' || kind === 'bush' ? leaves : plain, list, (d, p, e, s, c) => {
            p.set(d.x, hAt(W, d.x, d.z) - (kind === 'bush' ? 0.08 : 0), d.z); e.set(0, d.r, 0); s.setScalar(d.s);
            c.setHSL(0, 0, 0.82 + (d.r % 1) * 0.3); return true;
        }, kind === 'bush' && shadows);
    }

    // grass: a dense field that follows the apprentice (the painted ground carries it further out)
    const grassMat = paintMaterial(uniforms, { sway: false, fade: true, upLit: true, ring: GRASS_R, side: THREE.DoubleSide });
    const GRASS_CAP = 6400;
    const grass = new THREE.InstancedMesh(K.grassGeometry(7), grassMat, GRASS_CAP);
    grass.count = 0; grass.frustumCulled = false; grass.name = 'grass';
    grass.setColorAt(0, new THREE.Color(1, 1, 1));
    root.add(grass);
    const DENSE = { [BIOME.GLADE]: 16, [BIOME.FOREST]: 9, [BIOME.DEEP]: 4, [BIOME.HILLS]: 8, [BIOME.RIVER]: 7 };
    const GTINT = { [BIOME.HILLS]: 0xd0c47a, [BIOME.DEEP]: 0x86a072, [BIOME.FOREST]: 0xb8d0a8, [BIOME.RIVER]: 0xc8d8a8 };
    const gm = new THREE.Matrix4(), gq = new THREE.Quaternion(), gs = new THREE.Vector3(), gp = new THREE.Vector3(), gup = new THREE.Vector3(0, 1, 0), gc = new THREE.Color();
    const fillGrass = (fx, fz) => {
        let n = 0;
        const c0 = Math.floor((fx - GRASS_R) / GRASS_CELL), c1 = Math.floor((fx + GRASS_R) / GRASS_CELL);
        const r0 = Math.floor((fz - GRASS_R) / GRASS_CELL), r1 = Math.floor((fz + GRASS_R) / GRASS_CELL);
        for (let cj = r0; cj <= r1; cj++) for (let ci = c0; ci <= c1; ci++) {
            const cx = (ci + 0.5) * GRASS_CELL, cz = (cj + 0.5) * GRASS_CELL;
            if (Math.hypot(cx - fx, cz - fz) > GRASS_R + 2.2) continue;
            const r = makeRng((W.seed ^ (ci * 73856093) ^ (cj * 19349663)) >>> 0);
            for (let t = 0; t < 16; t++) {
                const x = (ci + r()) * GRASS_CELL, z = (cj + r()) * GRASS_CELL, rot = r() * 6.28, sc = 0.55 + r() * 0.55, keep = r();
                if (x < 2 || z < 2 || x > W.size - 2 || z > W.size - 2) continue;
                const k = Math.floor(z / CELL) * N + Math.floor(x / CELL), b = W.B[k];
                if (t >= (DENSE[b] || 0) * (lite ? 0.6 : 1) || !W.WALK[k] || W.PATH[k]) continue;
                if (Math.hypot(x - yard.x, z - yard.z) < yard.r + 0.5 - keep * 2) continue;
                if (n >= GRASS_CAP) break;
                gq.setFromAxisAngle(gup, rot); gs.setScalar(sc); gp.set(x, hAt(W, x, z), z);
                gm.compose(gp, gq, gs);
                grass.setMatrixAt(n, gm);
                grass.setColorAt(n, gc.set(GTINT[b] || 0xffffff).multiplyScalar(0.9 + keep * 0.2));
                n++;
            }
        }
        grass.count = n;
        grass.instanceMatrix.needsUpdate = true;
        grass.instanceColor.needsUpdate = true;
    };

    const flowers = [];
    for (let n = 0; n < 16000 && flowers.length < 1100; n++) {
        const x = 6 + rng() * (W.size - 12), z = 6 + rng() * (W.size - 12);
        const k = Math.floor(z / CELL) * N + Math.floor(x / CELL);
        const b = W.B[k];
        if (!W.WALK[k] || W.PATH[k] || b === BIOME.BEACH || b === BIOME.SEA || b === BIOME.RIVER) continue;
        if (Math.hypot(x - L.tower.x, z - L.tower.z) < 14) continue;
        if ((b === BIOME.GLADE && rng() < 0.3) || rng() < 0.04) flowers.push({ x, z, r: rng(), h: rng() });
    }
    const FLOWER = [0xf4e04a, 0xf08ab0, 0xffffff, 0xb08af0, 0xf0a040, 0x8ac8f8];
    inst(K.flowerGeometry(), plain, flowers, (f, p, e, s, c) => { p.set(f.x, hAt(W, f.x, f.z), f.z); e.set(0, f.r * 6, 0); s.setScalar(0.8 + f.h * 0.5); c.set(FLOWER[Math.floor(f.h * FLOWER.length)]); return true; }, false);

    // keep the near detail around the apprentice: called every frame, it only does work after a few steps' walk
    const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), near = lite ? TREE_NEAR * 0.7 : TREE_NEAR;
    let lastTree = null, lastGrass = null;
    const lod = (focus, force = false) => {
        uniforms.uFocus?.value.copy(focus);
        if (force || !lastGrass || Math.hypot(focus.x - lastGrass.x, focus.z - lastGrass.z) > GRASS_CELL) {
            lastGrass = { x: focus.x, z: focus.z };
            fillGrass(focus.x, focus.z);
        }
        if (!force && lastTree && Math.hypot(focus.x - lastTree.x, focus.z - lastTree.z) < 4) return;
        lastTree = { x: focus.x, z: focus.z };
        for (const g of treeLod) {
            for (const i of g.hidden) g.lo.setMatrixAt(i, g.mats[i]);
            g.hidden.length = 0;
            let n = 0;
            for (let i = 0; i < g.list.length && n < g.cap; i++) {
                const t = g.list[i];
                if (Math.abs(t.x - focus.x) > near || Math.abs(t.z - focus.z) > near || Math.hypot(t.x - focus.x, t.z - focus.z) > near) continue;
                g.hi.setMatrixAt(n, g.mats[i]); g.hi.setColorAt(n, g.cols[i]);
                g.lo.setMatrixAt(i, ZERO); g.hidden.push(i);
                n++;
            }
            g.hi.count = n;
            g.hi.instanceMatrix.needsUpdate = true; g.hi.instanceColor.needsUpdate = true;
            g.lo.instanceMatrix.needsUpdate = true;
        }
    };

    // ---------------------------------------------------------- landmarks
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
    const st = W.stations;
    add(K.boardGeometry(), st.board.x, st.board.z, { rot: 0.15 });
    add(K.chestGeometry(), st.chest.x, st.chest.z, { rot: -0.2 });
    add(K.mortarGeometry(), st.mortar.x, st.mortar.z, { rot: 0.5 });
    // the great oak, Pip's garden, the stall, the stones
    add(K.greatOakGeometry(), L.oak.x, L.oak.z - 3.5, { mat: leaves });
    // a ring of stepping stones round the yard and a bench by the door
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + 0.1; add(K.rockGeometry('stone', i % 2), yard.x + Math.cos(a) * (yard.r + 0.4), yard.z + Math.sin(a) * (yard.r + 0.4), { rot: i, s: 0.42, cast: false }).scale.y = 0.22; }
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
            K.part(new THREE.TorusGeometry(2.4, 0.9, 8, 16, Math.PI), 0x6a665e, { y: 0, jitter: 0.1, m: 'rock' }),
            K.part(K.lumpy(1.1, 1, { seed: 81, amp: 0.25, flat: true }), 0x6a665e, { x: -2.6, y: 0.4, sy: 1.1, m: 'rock', top: 0x6e8a48, topAmt: 0.5 }),
            K.part(K.lumpy(1.1, 1, { seed: 82, amp: 0.25, flat: true }), 0x6a665e, { x: 2.6, y: 0.4, sy: 1.1, m: 'rock', top: 0x6e8a48, topAmt: 0.5 }),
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
            parts.push(K.part(K.box(br.w + 0.2, 0.18, len / segs + 0.05), i % 2 ? 0x8a6a48 : 0x9a7854, { y: y - 0.09, z: (t - 0.5) * len, rx: -Math.cos(t * Math.PI) * 0.15, m: 'wood' }));
            if (i % 3 === 0) for (const sx of [-1, 1]) parts.push(K.part(K.box(0.14, 0.9, 0.14), 0x6a4a30, { x: sx * (br.w / 2 + 0.05), y: y + 0.4, z: (t - 0.5) * len, m: 'bark' }));
        }
        for (const sx of [-1, 1]) parts.push(K.part(K.box(0.1, 0.1, len), 0x7a5a3a, { x: sx * (br.w / 2 + 0.05), y: 1.0, z: 0, m: 'wood' }));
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
    return { root, sea, seaTex, riverTex, windows, winMat, nodes, leaves, uniforms, signs, lod };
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
