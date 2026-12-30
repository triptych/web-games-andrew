/**
 * world.js — builds the island and answers questions about it. Lives on the main thread; the
 * drawing workers get `scene()` once and never call back.
 */
import { Heightmap } from './heightmap.js';
import { RegionMap } from './regions.js';
import { Land, HN } from './land.js';
import { Fauna } from './fauna.js';
import { generateCavePath, buildCaveTunnel, buildCrystalCluster, buildHands } from './cave.js';
import * as S from './structures.js';
import { makeRng } from './noise.js';
import { makeMesh, mergeMesh, buildBlob } from '../engine/mesh.js';
import { compileMesh, LAND_HALF, MAP_N, MAT } from '../engine/raster.js';
import { ISLAND_RADIUS } from '../config.js';
import { PROTO_ID } from './protos.js';
import { NOTES, CURIOS } from './notes.js';

const CELL = 8;

export class World {
    constructor(seed) {
        this.seed = seed;
        this.heightmap = new Heightmap(seed, ISLAND_RADIUS);
        this.regionMap = new RegionMap(seed, ISLAND_RADIUS, this.heightmap);
        this.rng = makeRng(seed + 31337);
        this.statics = [];     // { mesh, x, y, z, rot }
        this.sites = {};       // named places: { x, y, z, rot, ... }
        this.walls = [];       // world-space collision segments
        this.furniture = [];   // tables and cases indoors, in their building's own axes
        this.benches = [];
        this.occluders = [];   // footprints that cast shadows
        const land = this.land = new Land(seed, this.heightmap, this.regionMap);

        this._sites();
        this._cave();
        this._streams();
        this._trails();
        for (const s of Object.values(this.sites)) land._disc(s.door[0], s.door[1], 5.5, (k) => { land.keep[k] = 1; });
        land.plant();
        this._dress();
        this._sightlines();
        // Nothing grows through floors, stairs or basins.
        const { library: a, museum: b, lighthouse: c, garden: g } = this.sites;
        land.bare = (x, z) => { for (const [s, w, d0, d1] of [[a, 7, -5.4, 6], [b, 8, -6.4, 9]]) { const [u, v] = s.local(x, z); if (Math.abs(u) < w && v > d0 && v < d1) return true; } return Math.hypot(x - c.x, z - c.z) < 5 || Math.hypot(x - g.x, z - g.z) < 3; };
        land.paint();
        this._index();
        this.fauna = new Fauna(this, makeRng(seed + 3033));
    }

    // ---------- layout ----------
    point(type, n = 0) { return this.regionMap.points.filter((p) => p.type === type)[n]; }

    _site(name, p, r0, r1, strength = 1, y) {
        // Doors look out to sea, unless the ground falls away there: then they turn to where it is level,
        // so the building can be seen by whoever walks up to it.
        const sea = Math.atan2(p.x, p.z), y0 = y ?? this.h(p.x, p.z); let rot = sea, bs = 1e9;
        if (name !== 'lighthouse') for (let i = -8; i <= 8; i++) { const a = sea + i * 0.2618; let c = Math.abs(i) * 0.28; for (const r of [20, 30]) { const d = this.h(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r) - y0; c += d < 0 ? -d : d * 0.8; if (y0 + d < 1) c += 6; } if (c < bs) { bs = c; rot = a; } }
        const s = { name, x: p.x, z: p.z, rot, y: this.land.pad(p.x, p.z, r0, r1, y, strength) };
        s.c = Math.cos(rot); s.s = Math.sin(rot);
        s.at = (lx, lz) => [s.x + lx * s.c + lz * s.s, s.z - lx * s.s + lz * s.c];
        s.local = (x, z) => { const dx = x - s.x, dz = z - s.z; return [dx * s.c - dz * s.s, dx * s.s + dz * s.c]; };
        return this.sites[name] = s;
    }

    /** A walk saved where a table has since been put begins again just inside that building's door. */
    freeOf(x, z, y) {
        for (const f of this.furniture) {
            const [u, v] = f.site.local(x, z);
            if (Math.abs(y - f.site.y) < 3 && Math.abs(u - f.x) < f.hw + 0.45 && Math.abs(v - f.z) < f.hd + 0.45) return f.site.at(0, f.site === this.sites.museum ? 4.6 : 3.2);
        }
        return [x, z];
    }

    _build(site, b, sink = 0) {
        const mesh = b.mesh || b;
        this.statics.push({ mesh: compileMesh(mesh), x: site.x, y: site.y - sink, z: site.z, rot: site.rot });
        for (const w of b.walls || []) this.walls.push([...site.at(w[0], w[1]), ...site.at(w[2], w[3])]);
        for (const [x, z, hw, hd] of b.solids || []) { this.furniture.push({ site, x, z, hw, hd }); const q = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, c]) => site.at(x + a, z + c)); for (let i = 0; i < 4; i++) this.walls.push([...q[i], ...q[(i + 1) % 4]]); }
        return b;
    }

    _sites() {
        const { land } = this, P = (t, n) => this.point(t, n);
        const lib = this._site('library', P('library'), 9.5, 34), b = this._build(lib, S.buildLibrary(this.seed >>> 5));
        Object.assign(lib, { mirror: b.mirror, floor: b.floor, lamps: b.lamps, door: lib.at(0, 9.6) });
        this.occluders.push([lib.x, lib.z, 6.2, 4.7, lib.rot, lib.y + 5.2]);
        const mus = this._site('museum', P('museum'), 11.5, 36), m = this._build(mus, S.buildMuseum(this.seed >>> 9));
        Object.assign(mus, { piece: m.piece, floor: m.floor, lamps: m.lamps, door: mus.at(0, 11.6) });
        this.occluders.push([mus.x, mus.z, 7.2, 5.8, mus.rot, mus.y + 5.4]);
        const lh = this._site('lighthouse', P('lighthouse'), 10, 30), l = this._build(lh, S.buildLighthouse());
        Object.assign(lh, { light: l.light, door: lh.at(0, 6.4) });
        this.occluders.push([lh.x, lh.z, 2, 2, 0, lh.y + 17]);
        const [cx, cz] = lh.at(-8.5, -3), cot = { x: cx, z: cz, y: lh.y, rot: lh.rot + 0.5 };
        cot.c = Math.cos(cot.rot); cot.s = Math.sin(cot.rot); cot.at = (a, c) => [cot.x + a * cot.c + c * cot.s, cot.z - a * cot.s + c * cot.c];
        this.cottage = cot; land.pad(cx, cz, 4.5, 9, lh.y); this._build(cot, S.buildCottage()); this.occluders.push([cx, cz, 2.6, 2.2, cot.rot, lh.y + 3.4]);
        land.glowSpots.push({ x: cot.at(0, 3.5)[0], z: cot.at(0, 3.5)[1], r: 5 });

        const g = this._site('garden', P('garden'), 11, 30); this._build(g, S.buildFountain()); g.door = g.at(0, 11); land.solids.push({ x: g.x, z: g.z, r: 2.2 });
        const c = this._site('cemetery', P('cemetery'), 12, 32, 0.9); { const [x, z] = c.at(0, 12); this._build({ ...c, x, z, y: this.h(x, z) }, S.buildGate()); c.door = c.at(0, 14.5); for (const q of [-1.75, 1.75]) { const [a, d] = c.at(q, 12); land.solids.push({ x: a, z: d, r: 0.45 }); } }
        const r = this._site('ruins', P('ruins'), 13, 34, 0.85); { const [x, z] = r.at(0, 10); this._build({ ...r, x, z, y: this.h(x, z) }, S.buildArch()); r.door = r.at(0, 13); for (const q of [-2.1, 2.1]) { const [a, d] = r.at(q, 10); land.solids.push({ x: a, z: d, r: 0.6 }); } }
        const st = this._site('stones', P('meadow', 1) || P('meadow'), 10, 28, 0.9); st.door = st.at(0, 11);
        const cp = this._site('camp', P('forest', 1) || P('forest'), 5, 13, 0.9); cp.door = cp.at(0, 4); land.glowSpots.push({ x: cp.x, z: cp.z, r: 11 });

        // Shore places: walk out from the region point until the beach meets the water.
        const coast = (p, level) => { const d = Math.hypot(p.x, p.z), ux = p.x / d, uz = p.z / d; let q = d; while (q < 300 && this.h(ux * q, uz * q) > level) q += 0.5; while (q > 60 && this.h(ux * q, uz * q) < level) q -= 0.5; return { x: ux * q, z: uz * q }; };
        const pr = coast(P('shore', 0), 0.75), pier = this.sites.pier = { name: 'pier', ...pr, y: 1.02, rot: Math.atan2(pr.x, pr.z), len: 17 };
        pier.c = Math.cos(pier.rot); pier.s = Math.sin(pier.rot); pier.at = (a, b2) => [pier.x + a * pier.c + b2 * pier.s, pier.z - a * pier.s + b2 * pier.c]; pier.local = (x, z) => { const dx = x - pier.x, dz = z - pier.z; return [dx * pier.c - dz * pier.s, dx * pier.s + dz * pier.c]; };
        this._build(pier, S.buildPier(pier.len)); pier.door = pier.at(0, -2.5);
        const w = P('shore', 1) && coast(P('shore', 1), 0.3); if (w) { this.sites.wreck = { name: 'wreck', ...w, y: this.h(w.x, w.z) - 0.45, rot: Math.atan2(w.x, w.z) + 1.1, door: [w.x * 0.95, w.z * 0.95] }; const q = this.sites.wreck; q.c = Math.cos(q.rot); q.s = Math.sin(q.rot); q.at = (a, b2) => [q.x + a * q.c + b2 * q.s, q.z - a * q.s + b2 * q.c]; this._build(q, S.buildWreck()); land._disc(q.x, q.z, 6, (k) => { land.keep[k] = 1; }); }
    }

    h(x, z) { return this.heightmap.heightAt(x, z); }

    _cave() {
        const { land } = this, rng = makeRng(this.seed + 2024), p = this.point('cave');
        const l = Math.hypot(p.x, p.z), dir = [-p.x / l, -p.z / l], y = this.h(p.x, p.z) - 0.1;
        const path = this.cavePath = generateCavePath(rng, { x: p.x, y, z: p.z }, dir);
        const lat = (x, z) => [(x - p.x) * dir[0] + (z - p.z) * dir[1], Math.abs(-(x - p.x) * dir[1] + (z - p.z) * dir[0])];
        // The hill over the tunnel, then a level approach cut in front of it.
        for (let i = 2; i < path.length; i++) { const q = path[i], top = q.y + q.r * (q.r > 4 ? 0.85 : 1.15) + 2.4; land._disc(q.x, q.z, q.r + 12, (k, d) => { const t = top - Math.max(0, d - q.r - 1.5) ** 1.5 * 0.4; if (land.height[k] < t) land.height[k] = t; if (d < 9) land.wear[k] = 0; }); }
        land._disc(p.x, p.z, 20, (k, d, x, z) => { const [s, a] = lat(x, z); if (s > (a > 2.9 ? 6 : 0.9) || s < -14) return; const w = (s > 0.9 ? 1 - (s - 0.9) / 5.1 : 1) * (1 - Math.max(0, Math.min(1, (a - 3) / 8))) * (1 - Math.max(0, (-s - 6) / 8)); land.height[k] += (y - land.height[k]) * w; if (w > 0.4) land.keep[k] = 1; });
        land._disc(p.x + dir[0], p.z + dir[1], 5, (k) => { land.keep[k] = 1; });      // nothing takes root in the doorway
        this.hole = [p.x, p.z, dir[0], dir[1]];
        // Solid ground under the threshold, where the hillside was opened.
        { const q = makeMesh(), [dx, dz] = dir, v = (s, a) => [p.x + dx * s - dz * a, y - 0.03, p.z + dz * s + dx * a]; q.verts.push(v(-1.6, -3.4), v(-1.6, 3.4), v(3.6, 3.4), v(3.6, -3.4)); q.tris.push([0, 2, 1, [124, 110, 86], MAT.ROCK], [0, 3, 2, [124, 110, 86], MAT.ROCK]); if ((q.verts[2][0] - q.verts[0][0]) * (q.verts[1][2] - q.verts[0][2]) - (q.verts[2][2] - q.verts[0][2]) * (q.verts[1][0] - q.verts[0][0]) > 0) q.tris = q.tris.map(([a, b, c, k, m]) => [a, c, b, k, m]); this.statics.push({ mesh: compileMesh(q), x: 0, y: 0, z: 0, rot: 0 }); }
        const back = [p.x - dir[0] * 7, p.z - dir[1] * 7];
        this.sites.cave = { name: 'cave', x: p.x, z: p.z, y, dir, door: back };
        const tunnel = this.tunnel = buildCaveTunnel(path, rng); this.statics.push({ mesh: compileMesh(tunnel), x: 0, y: 0, z: 0, rot: 0 });
        this.caveLamps = [];
        for (let i = 0; i < 17; i++) {
            const n = i < 8 ? 9 + i * 2 + ((rng() * 2) | 0) : 30 + ((rng() * 8) | 0), q = path[Math.min(path.length - 3, n)], a = rng() * 6.283, d = q.r * 0.76, { mesh, color } = buildCrystalCluster(rng);
            const x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d;
            // Keep each one within its own stretch of tunnel wall.
            if (path.some((o, j) => Math.abs(j - n) > 1 && Math.hypot(o.x - x, o.z - z) < o.r * 0.55)) continue;
            const s = q.r > 4 ? 1.5 : 0.8;
            this.statics.push({ mesh: compileMesh(mesh), x, y: q.y, z, rot: rng() * 6, s });
            this.caveLamps.push([x, q.y + s, z, color[0] / 270, color[1] / 270, color[2] / 270, 0.14 / s]);
        }
        // Hands painted on the chamber wall, where no crystal stands in front of them.
        { const q = path[34]; let aim = 0, room = -1; const back = Math.atan2(path[30].x - q.x, path[30].z - q.z), on = Math.atan2(path[38].x - q.x, path[38].z - q.z); for (let a = 0; a < 6.283; a += 0.131) { if (Math.cos(a - back) > 0.25 || Math.cos(a - on) > 0.6) continue; let r = 9; for (const l of this.caveLamps) if (Math.hypot(l[0] - q.x, l[2] - q.z) < 9) r = Math.min(r, Math.abs(Math.atan2(Math.sin(a - Math.atan2(l[0] - q.x, l[2] - q.z)), Math.cos(a - Math.atan2(l[0] - q.x, l[2] - q.z))))); if (r > room) { room = r; aim = a; } }
          const { mesh, hit } = buildHands(tunnel, [q.x, q.y + 1.55, q.z], aim, makeRng(this.seed + 88)); if (hit) { this.statics.push({ mesh: compileMesh(mesh), x: 0, y: 0, z: 0, rot: 0 }); const l = Math.hypot(hit.N[0], hit.N[2]) || 1; this.hands = { x: hit.P[0] + hit.N[0] / l * 1.7, z: hit.P[2] + hit.N[2] / l * 1.7, y: q.y, look: [hit.P[0], hit.P[2]] }; } }
        // A still pool in the chamber.
        const c = path[35], pool = makeMesh(); mergeMesh(pool, { verts: [[0, 0, 0], ...Array.from({ length: 18 }, (_, i) => [Math.sin(i / 18 * 6.283) * 2.75, 0, Math.cos(i / 18 * 6.283) * 2.6])], tris: Array.from({ length: 18 }, (_, i) => [0, i + 1, (i + 1) % 18 + 1, [60, 170, 190], MAT.GLOW]) });
        for (const t of pool.tris) { const v = 0.95 + rng() * 0.1; t[3] = [38 * v, 128 * v, 150 * v]; t[4] = MAT.POOL; }
        this.statics.push({ mesh: compileMesh(pool), x: c.x, y: c.y + 0.07, z: c.z, rot: 0 }); this.caveLamps.push([c.x, c.y + 0.5, c.z, 0.25, 0.75, 0.9, 0.12]);
        this.cavePool = c;
        { const rim = makeMesh(); for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283 + rng() * 0.1, r = 2.62 + rng() * 0.3, s = 0.28 + rng() * 0.34, g = 122 + rng() * 34, b = buildBlob(0.8 * s, 1, [g, g * 0.96, g * 0.92], 0.16, rng); for (const v of b.verts) v[1] *= 0.7; for (const t of b.tris) t[4] = MAT.CAVE; mergeMesh(rim, b, Math.sin(a) * r, 0.1, Math.cos(a) * r); } this.statics.push({ mesh: compileMesh(rim), x: c.x, y: c.y, z: c.z, rot: 0 }); }
        // Boulders framing the mouth.
        this._mouth = () => { for (let i = 0; i < 15; i++) { const a = -0.35 + i / 14 * 3.84, r = 3.05 + rng() * 0.45, h = Math.sin(a) * r * 1.02 + 1, o = Math.cos(a) * r, s = 1 + rng() * 0.75, k = 0.3 + rng() * 0.9; land.props.push(this._pid('rock' + (1 + (i % 4))), p.x + dir[0] * k - dir[1] * o, y + h - 0.7 * s, p.z + dir[1] * k + dir[0] * o, rng() * 6, s * 1.25); }
            // Bury the cut edges of the hill on both sides: broken rock, ferns, a bush or two.
            for (const q of [-1, 1]) for (let i = 0; i < 16; i++) { const o = q * (3.9 + rng() * 5.2), k = -0.8 + rng() * 2.6, x = p.x + dir[0] * k - dir[1] * o, z = p.z + dir[1] * k + dir[0] * o, n = i < 9 ? 'rock' : i < 13 ? 'fern' : 'bush', s = n === 'rock' ? 1.3 + rng() * 1.5 : 1.1 + rng() * 0.5; land.props.push(this._pid(n + (1 + (i % 4))), x, this.h(x, z) - (n === 'rock' ? 0.45 * s : 0.05), z, rng() * 6, s); } };
    }

    _streams() {
        const rng = makeRng(this.seed + 555); this.streams = [];
        // Keep water off the ground you approach a place by.
        this.land.fronts = Object.values(this.sites).filter((s) => s.at).flatMap((s) => [[...s.at(0, 14), 13], [s.x, s.z, 17]]);
        for (let i = 0, n = 0; i < 26 && n < 5; i++) {
            const a = rng() * 6.283, d = (0.12 + rng() * 0.3) * ISLAND_RADIUS, x = Math.cos(a) * d, z = Math.sin(a) * d;
            if (this.h(x, z) < 22 || this.streams.some((s) => Math.hypot(s[0].x - x, s[0].z - z) < 45) || Object.values(this.sites).some((s) => Math.hypot(s.x - x, s.z - z) < 30)) continue;
            const s = this.land.stream(x, z, this.streams); if (!s) continue;
            this.streams.push(s); n++;
        }
        for (const s of this.streams) {
            const m = makeMesh(); let L = null;
            s.forEach((p, i) => { const q = s[Math.max(0, i - 1)], r = s[Math.min(s.length - 1, i + 1)], l = Math.hypot(r.x - q.x, r.z - q.z) || 1, w = p.w + 0.55, nx = -(r.z - q.z) / l * w, nz = (r.x - q.x) / l * w, k = m.verts.length, y = Math.max(p.y - 0.1, -0.05), tag = [p.w * 100, 0, 1];      // the shader reads the width from the colour
                m.verts.push([p.x + nx, y, p.z + nz], [p.x, y - 0.02, p.z], [p.x - nx, y, p.z - nz]); if (L !== null) for (const o of [0, 1]) m.tris.push([L + o, k + o, k + o + 1, tag, MAT.STREAM], [L + o, k + o + 1, L + o + 1, tag, MAT.STREAM]); L = k; });
            // Split so culling works on short lengths.
            for (let i = 0; i < m.tris.length; i += 48) { const part = makeMesh(), map = new Map(); for (const t of m.tris.slice(i, i + 48)) part.tris.push([...t.slice(0, 3).map((v) => { if (!map.has(v)) { map.set(v, part.verts.length); part.verts.push(m.verts[v]); } return map.get(v); }), t[3], t[4]]); this.statics.push({ mesh: compileMesh(part), x: 0, y: 0, z: 0, rot: 0 }); }
        }
    }

    _trails() {
        // Join every place to its nearest neighbour already on the network, then add two loops.
        const { land } = this, nodes = Object.values(this.sites).map((s) => ({ s, x: s.door[0], z: s.door[1] })), on = [nodes[0]], off = nodes.slice(1);
        this.trails = [];
        const S = this.sites; land.avoid = [[S.library.x, S.library.z, 9.3], [S.museum.x, S.museum.z, 11.2], [S.lighthouse.x, S.lighthouse.z, 6], [...S.lighthouse.at(-8.5, -3), 5], [S.garden.x, S.garden.z, 10.6], [S.ruins.x, S.ruins.z, 14], [S.cemetery.x, S.cemetery.z, 11.5], ...this.cavePath.filter((_, i) => i % 3 === 0).map((p) => [p.x, p.z, p.r + 3])];
        const lay = (a, b) => { const r = land.route(a, b) || land.route(a, b, false); if (r) { r.from = a.s.name; r.to = b.s.name; land.tread(r); this.trails.push(r); } };
        while (off.length) { let best = [1e9]; for (const a of on) for (const b of off) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < best[0]) best = [d, a, b]; } lay(best[1], best[2]); off.splice(off.indexOf(best[2]), 1); on.push(best[2]); }
        const far = []; for (const a of nodes) for (const b of nodes) if (a !== b && a.s.name < b.s.name) far.push([Math.hypot(a.x - b.x, a.z - b.z), a, b]);
        far.sort((a, b) => a[0] - b[0]); for (const i of [nodes.length + 1, nodes.length + 5]) if (far[i]) lay(far[i][1], far[i][2]);
    }

    _pid(n) { return PROTO_ID[n]; }

    /** Hand-placed things, once the wild ones are down. */
    _dress() {
        const { land, rng } = this, { sites: s } = this;
        const put = (n, x, z, rot = rng() * 6, k = 1, sink = 0.05, r = 0) => { land.put(n, x, z, rot, k, sink); if (r) land.solids.push({ x, z, r }); };
        for (const n of ['library', 'museum']) { const b = s[n]; land._disc(b.x, b.z, 11.5, (k, d, x, z) => { const [u, v] = b.local(x, z); if (Math.abs(u) < b.floor.w / 2 + 1.5 && Math.abs(v) < b.floor.d / 2 + 1.5) land.height[k] = Math.min(land.height[k], b.y - 0.02); }); }
        this._mouth();
        for (const n of ['library', 'museum']) for (const q of [-1, 1]) { const [x, z] = s[n].at(q * (n === 'library' ? 2.1 : 2.6), n === 'library' ? 6.2 : 9.6); put('lamp', x, z, s[n].rot + (q > 0 ? 0 : Math.PI), 1, 0.05, 0.15); land.glowSpots.push({ x, z, r: 6.5 }); land.shade.push([x, z, 0.5, 60]); }
        for (const o of [s.library, s.museum]) land.shade.push([o.x, o.z, 10, 130]);
        // Graves in uneven rows.
        for (let r = 0; r < 5; r++) for (let c = -4; c <= 4; c++) { if (c === 0 || rng() < 0.2) continue; const [x, z] = s.cemetery.at(c * 2.1 + rng() * 0.5, 7.5 - r * 3.6 + rng() * 0.5); put('grave' + (1 + ((rng() * 3) | 0)), x, z, s.cemetery.rot + (rng() - 0.5) * 0.25, 0.9 + rng() * 0.25, 0.08, 0.42); land.shade.push([x, z, 0.9, 90]); }
        { const [x, z] = s.cemetery.at(5.5, 9.5); put('lamp', x, z, 0, 1, 0.05, 0.15); land.glowSpots.push({ x, z, r: 6 }); }
        // Garden: hedge ring with four openings, blossom at the corners.
        for (let i = 0; i < 28; i++) { if (i % 7 === 0) continue; const a = i / 28 * 6.283, [x, z] = s.garden.at(Math.sin(a) * 9.6, Math.cos(a) * 9.6); put('hedge', x, z, s.garden.rot + a, 1, 0.06, 0.95); land.shade.push([x, z, 1.3, 90]); }
        for (let i = 0; i < 90; i++) { const a = rng() * 6.283, d = 3.3 + rng() * 5, [x, z] = s.garden.at(Math.sin(a) * d, Math.cos(a) * d); if (Math.min(Math.abs(Math.sin(a) * d), Math.abs(Math.cos(a) * d)) > 1.1) put('flowers' + (1 + ((a * 0.64) | 0) % 4), x, z, a, 0.9 + rng() * 0.4); }
        for (const q of [0.785, 2.356, 3.927, 5.498]) { const [x, z] = s.garden.at(Math.sin(q) * 6.4, Math.cos(q) * 6.4); put('blossom' + (1 + ((q * 3) | 0) % 4), x, z, q, 0.85, 0.1, 0.3); land.canopy.push(x, s.garden.y + 2.6, z, 1.8, 1.4); }
        // Ruins: a broken hall.
        for (let i = 0; i < 6; i++) for (const q of [-1, 1]) { const [x, z] = s.ruins.at(q * 4.2, 6.5 - i * 3); put('column' + [1, 2, 1, 3, 2, 1][(i + (q > 0 ? 2 : 0)) % 6], x, z, s.ruins.rot, 1, 0.05, 0.5); land.shade.push([x, z, 1, 90]); }
        for (let i = 0; i < 9; i++) { const q = i % 2 ? 1 : -1, [x, z] = s.ruins.at(q * 7.6 + rng() * 0.6, 7 - i * 1.9), rot = s.ruins.rot + 1.571 + (rng() - 0.5) * 0.12; put('wall' + (1 + (i % 3)), x, z, rot, 1, 0.1); const c = Math.cos(rot) * 1.4, d = Math.sin(rot) * 1.4; this.walls.push([x - c, z + d, x + c, z - d]); }
        for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, [x, z] = s.stones.at(Math.sin(a) * 7, Math.cos(a) * 7); if (i === 4) continue; put('stone' + (1 + (i % 3)), x, z, s.stones.rot + a, 0.95 + rng() * 0.3, 0.15, 0.6); land.shade.push([x, z, 1.4, 100]); land.canopy.push(x, this.h(x, z) + 1.6, z, 0.55, 1.6); }
        put('campfire', s.camp.x, s.camp.z, 0, 1, 0.03, 0.7); for (const a of [0.6, 2.7, 4.6]) put('log', s.camp.x + Math.sin(a) * 2.5, s.camp.z + Math.cos(a) * 2.5, a, 0.85, 0.05, 0.4);
        { const [x, z] = s.pier.at(3.4, -2.2); put('boat', x, z, s.pier.rot + 0.5, 1, 0.1, 1); const [a, b] = s.pier.at(-1.5, -0.6); put('lamp', a, b, s.pier.rot, 1, 0.05, 0.15); land.glowSpots.push({ x: a, z: b, r: 6 }); }
        // Benches where a trail has a view: high ground that falls away toward the sea.
        const cand = [];
        for (const t of this.trails) for (let i = 2; i < t.length - 2; i += 2) { const p = t[i], d = Math.hypot(p.x, p.z), ux = p.x / d, uz = p.z / d, x = p.x + ux * 2.6, z = p.z + uz * 2.6, h = this.h(x, z); if (h < 6 || Math.abs(h - this.h(p.x, p.z)) > 0.9 || land.keep[land._k(x, z)]) continue; let v = 0; for (const q of [8, 16, 30, 50]) v += Math.min(12, h - this.h(x + ux * q, z + uz * q)) - (this._near(x + ux * q, z + uz * q) ? 5 : 0); cand.push([v, x, z, Math.atan2(ux, uz)]); }
        cand.sort((a, b) => b[0] - a[0]);
        for (const [, x, z, rot] of cand) { if (this.benches.length >= 7) break; if (this.benches.some((b) => Math.hypot(b.x - x, b.z - z) < 48)) continue; this.benches.push({ x, z, rot, y: this.h(x, z) }); }
        { const [x, z] = s.garden.at(-5.4, 0); this.benches.push({ x, z, rot: s.garden.rot + 1.571, y: s.garden.y }); const [a, b] = s.pier.at(0, 0); this.benches.push({ x: a - Math.sin(s.pier.rot) * 4 - Math.cos(s.pier.rot) * 3, z: b - Math.cos(s.pier.rot) * 4 + Math.sin(s.pier.rot) * 3, rot: s.pier.rot, y: 0 }); }
        for (const b of this.benches) { this._clear(b.x + Math.sin(b.rot) * 3, b.z + Math.cos(b.rot) * 3, 4); b.y = this.h(b.x, b.z); put('bench', b.x, b.z, b.rot, 1, 0.02, 0.55); land.shade.push([b.x, b.z, 1.2, 80]); }
        // Cairns where trails begin, signposts at the doors of the island's quieter places.
        for (const n of ['stones', 'camp', 'ruins']) { const d = s[n].door; put('cairn', d[0] + 2.3, d[1] + 0.8, 0, 0.75, 0.05, 0.4); }
        this._signs();
        this._wayside();
        this._crossings();
        this._curios();
        // Nothing tall between a door and whoever is walking up to it.
        for (const n of ['library', 'museum', 'garden', 'ruins', 'cemetery']) for (let d = 10; d <= 31; d += 3) { const [x, z] = s[n].at(0, d); this._clear(x, z, 3 + d * 0.13, true); }
        { const [x, z] = this.sites.cemetery.at(-2.1, 0.3); this._clear(x, z, 0.8); put('grave1', x, z, this.sites.cemetery.rot, 0.55, 0.05, 0.3); }
        this._notes();
    }

    /**
     * Something to walk past. Every thirty metres or so a trail gets a run of dry-stone wall, a length
     * of old fence, a drift of flowers, a leaning rock with ferns, or a tree in blossom.
     */
    _wayside() {
        const { land, rng } = this, wild = (x, z, r) => this.h(x, z) > 1.2 && !this.benches.some((b) => Math.hypot(b.x + Math.sin(b.rot) * 2.5 - x, b.z + Math.cos(b.rot) * 2.5 - z) < 4) && !this.solidAt2(x, z, r) && land.wear[land._k(x, z)] < 0.86 && land.wet[land._k(x, z)] < 0.3;
        const drop = (n, x, z, rot, s, sink, r) => { land.put(n, x, z, rot, s, sink); if (r) land.solids.push({ x, z, r }); };
        let turn = (rng() * 5) | 0;
        for (const t of this.trails) for (let i = 4, next = 4; i < t.length - 4; i++) {
            if (i < next) continue; next = i + 6 + ((rng() * 5) | 0);
            if (Object.values(this.sites).some((s) => Math.hypot(s.x - t[i].x, s.z - t[i].z) < 21)) continue;
            const kind = turn++ % 5, side = rng() < 0.5 ? 1 : -1, off = (p, q, d) => { const l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return [p.x - (q.z - p.z) / l * d, p.z + (q.x - p.x) / l * d]; };
            if (kind < 2) {
                // Follow the trail's own bend, one panel at a time, stopping where the ground drops away.
                let [x, z] = off(t[i], t[i + 1], side * 2.7);
                for (let k = 0, j = i; k < 7 + rng() * 5 && j < t.length - 2; k++) {
                    while (j < t.length - 2 && Math.hypot(t[j].x - x, t[j].z - z) < 4) j++;
                    const [qx, qz] = off(t[j], t[j + 1] || t[j], side * 2.7), l = Math.hypot(qx - x, qz - z); if (l < 0.5) break;
                    const nx = x + (qx - x) / l * 2.1, nz = z + (qz - z) / l * 2.1, mx = (x + nx) / 2, mz = (z + nz) / 2;
                    if (Math.abs(this.h(nx, nz) - this.h(x, z)) > 0.75 || !wild(mx, mz, 1)) break;
                    if (kind || (rng() > 0.12)) { land.put((kind ? 'fence' : 'dry') + (1 + (k & 1)), mx, mz, Math.atan2(-(nz - z), nx - x), 1, kind ? 0.1 : 0.12); this.walls.push([x, z, nx, nz]); land.shade.push([mx, mz, 1.2, 60]); }
                    x = nx; z = nz;
                }
            } else if (kind === 2) {
                const n = 1 + ((rng() * 4) | 0); for (let k = 0; k < 46; k++) { const p = t[Math.min(t.length - 2, i + ((rng() * 4) | 0))], q = t[Math.min(t.length - 1, i + 4)], [x, z] = off(p, q, (rng() < 0.75 ? side : -side) * (1.9 + rng() ** 1.6 * 7)), a = x + rng() * 3 - 1.5, b = z + rng() * 3 - 1.5; if (wild(a, b, 0.2)) drop('flowers' + (rng() < 0.75 ? n : 1 + ((rng() * 4) | 0)), a, b, rng() * 6, 0.9 + rng() * 0.6, 0.03); }
            } else if (kind === 3) {
                const [x, z] = off(t[i], t[i + 1], side * 4.6), s = 1.7 + rng() * 0.7; if (!wild(x, z, 1.6) || land._slope(x, z) > 0.4) continue;
                drop('rock' + (1 + ((rng() * 4) | 0)), x, z, rng() * 6, s, 0.35 * s, 0.75 * s); land.shade.push([x, z, 1.2 * s, 80]); for (let k = 0; k < 9; k++) { const a = rng() * 6.283, d = 0.95 * s + rng() * 0.8, u = x + Math.sin(a) * d, v = z + Math.cos(a) * d; if (wild(u, v, -0.2)) drop((k < 6 ? 'fern' : 'flowers') + (1 + (k & 3)), u, v, a, 1 + rng() * 0.4, 0.04); }
            } else {
                const [x, z] = off(t[i], t[i + 1], side * 3.6); if (!wild(x, z, 1.8)) continue;
                const s = 1.1 + rng() * 0.3; drop('blossom' + (1 + ((rng() * 4) | 0)), x, z, rng() * 6, s, 0.12, 0.34 * s); land.canopy.push(x, this.h(x, z) + 3.7 * s, z, 2.1 * s, 1.7 * s); land.shade.push([x, z, 2.4 * s, 80]);
            }
        }
    }

    /** Flat stones where a trail meets a stream. */
    _crossings() {
        const { land, rng } = this, laid = []; this.steps = [];
        for (const t of this.trails) for (let i = 0; i < t.length - 1; i++) for (let u = 0; u < 1; u += 0.2) {
            const x = t[i].x + (t[i + 1].x - t[i].x) * u, z = t[i].z + (t[i + 1].z - t[i].z) * u; let near = null, d = 1.6;
            for (const s of this.streams) for (const p of s) { const q = Math.hypot(p.x - x, p.z - z); if (q < p.w + 0.35 && q < d + p.w) { near = p; d = q - p.w; } }
            if (!near || this.steps.some((o) => Math.hypot(o.x - x, o.z - z) < 1.05)) continue;
            const y = Math.max(near.y - 0.1, -0.05) + 0.1; this.steps.push({ x, z, y });
            const px = x + (rng() - 0.5) * 0.12, pz = z + (rng() - 0.5) * 0.12, turn = rng() * 6, size = 0.95 + rng() * 0.2;
            // Drawn a stride apart, however many trails share the ford.
            if (!laid.some((o) => Math.hypot(o[0] - px, o[1] - pz) < 1.5)) { laid.push([px, pz]); land.props.push(this._pid('slab' + (1 + (this.steps.length % 3))), px, y, pz, turn, size); }
            this._clearRocks(x, z, 1.7);
        }
    }
    _clearRocks(x, z, r) { const L = this.land, rocks = new Set([1, 2, 3, 4].map((v) => this._pid('rock' + v))), P = []; for (let i = 0; i < L.props.length; i += 6) if (!(rocks.has(L.props[i]) && Math.hypot(L.props[i + 1] - x, L.props[i + 3] - z) < r)) P.push(...L.props.slice(i, i + 6)); if (P.length !== L.props.length) { L.props = P; L.solids = L.solids.filter((s) => !(s.h && Math.hypot(s.x - x, s.z - z) < r)); } }

    /** Three things only this island has, on level ground a few steps from a trail. */
    _curios() {
        const { land } = this, rng = makeRng(this.seed + 777), names = Object.keys(CURIOS); this.curios = [];
        for (let i = names.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [names[i], names[j]] = [names[j], names[i]]; }
        const spots = []; for (const t of this.trails) for (let i = 3; i < t.length - 3; i++) for (const side of [1, -1]) { const p = t[i], q = t[i + 1], l = Math.hypot(q.x - p.x, q.z - p.z) || 1, x = p.x - (q.z - p.z) / l * 6.5 * side, z = p.z + (q.x - p.x) / l * 6.5 * side; if (this.h(x, z) < 1.4 || land._slope(x, z) > 0.24 || land.wet[land._k(x, z)] > 0.05 || land.wear[land._k(x, z)] > 0.02 || Object.values(this.sites).some((s) => Math.hypot(s.x - x, s.z - z) < 25)) continue; spots.push([x, z, Math.atan2(p.x - x, p.z - z), rng()]); }
        spots.sort((a, b) => a[3] - b[3]);
        for (const apart of [60, 30]) for (const [x, z, rot] of spots) {
            if (this.curios.length >= 3) break; if (this.curios.some((c) => Math.hypot(c.x - x, c.z - z) < apart) || this.benches.some((b) => Math.hypot(b.x - x, b.z - z) < 7)) continue;
            const name = names[this.curios.length], y = land.pad(x, z, 1.8, 4.5); this._clear(x, z, 3.4);
            this.statics.push({ mesh: compileMesh(S.CURIO_MODELS[name]()), x, y: y - 0.02, z, rot }); if (name !== 'kite') land.solids.push({ x, z, r: name === 'door' ? 0.5 : 0.85 }); land.shade.push([x, z, 1.6, 90]); this.curios.push({ name, x, z, y, rot });
        }
    }

    /** Give each note its spot in the world: { x, z, y, title, text }. */
    _notes() {
        this.notes = [];
        const pick = makeRng(this.seed + 1212), chosen = [...new Set(NOTES.map((n) => n.slot))].map((k) => { const l = NOTES.filter((n) => n.slot === k && (!n.piece || n.piece === this.sites.museum.piece)); return l[(pick() * l.length) | 0]; });
        for (const c of this.curios) this.notes.push({ x: c.x + Math.sin(c.rot) * 1.5, z: c.z + Math.cos(c.rot) * 1.5, y: c.y, title: CURIOS[c.name][0], text: CURIOS[c.name][1] });
        for (const n of chosen) {
            const s = n.site === 'cottage' ? this.cottage : this.sites[n.site]; if (!s) continue;
            if (n.hands) { const p = this.hands || this.cavePath[33]; this.notes.push({ ...n, x: p.x, z: p.z, y: p.y }); continue; }
            if (n.site === 'cottage') { const [x, z] = this.cottage.at(...n.near); this.notes.push({ ...n, x, z, y: this.h(x, z) }); continue; }
            if (n.path) { const p = this.cavePath[n.path]; this.notes.push({ ...n, x: p.x, z: p.z, y: p.y }); continue; }
            const flip = n.site === 'library' && this.sites.library.mirror ? -1 : 1, [x, z] = s.at(n.near[0] * flip, n.near[1]); this.notes.push({ ...n, x, z, y: n.up ? s.y + n.up : n.site === 'pier' ? s.y : ['library', 'museum'].includes(n.site) ? s.y : this.h(x, z) });
        }
    }

    /** A signpost at each place's door, off the path, one board for every trail that leaves. */
    _signs() {
        this.signs = [];
        for (const [name, s] of Object.entries(this.sites)) {
            const [dx, dz] = s.door, ways = [];
            for (const t of this.trails) for (const [end, other, i] of [[t.from, t.to, 4], [t.to, t.from, t.length - 5]]) if (end === name && ways.length < 4 && !ways.some((w) => w.to === other)) { const p = t[Math.max(0, Math.min(t.length - 1, i))]; ways.push({ to: other, turn: Math.atan2(p.x - dx, p.z - dz) }); }
            if (!ways.length) continue;
            // Stand where nobody walks and nothing is hidden: beside the door, never in front of it.
            let best = null, bs = 1e9; const out = Math.atan2(s.x - dx, s.z - dz);
            for (let i = 0; i < 24; i++) for (const r of [2.6, 3.4, 4.2]) { const a = i * 0.2618, x = dx + Math.sin(a) * r, z = dz + Math.cos(a) * r, k = this.land._k(x, z); const c = this.land.wear[k] * 6 + (this.solidAt2(x, z, 0.9) ? 9 : 0) + Math.max(0, Math.cos(a - out)) ** 3 * 9 + Math.max(0, -Math.cos(a - out)) ** 3 * 9 + ways.reduce((q, w) => q + Math.max(0, Math.cos(a - w.turn)) ** 8 * 4, 0) + Math.abs(this.h(x, z) - this.h(dx, dz)) * 2 + (this.h(x, z) < 0.5 ? 9 : 0) + r * 0.3 + (this.benches.some((b) => Math.hypot(b.x + Math.sin(b.rot) * 2 - x, b.z + Math.cos(b.rot) * 2 - z) < 2.6) ? 9 : 0) + (this.land.keep[k] === 1 && this.land.wear[k] > 0.3 ? 4 : 0); if (c < bs) { bs = c; best = [x, z]; } }
            const [x, z] = best, y = this.h(x, z); this.statics.push({ mesh: compileMesh(S.buildSign(ways.map((w) => w.turn))), x, y, z, rot: 0 }); this.land.solids.push({ x, z, r: 0.12 }); this.signs.push({ x, y, z, ways }); this.land.shade.push([x, z, 0.5, 60]);
        }
    }
    solidAt2(x, z, r) { return this.land.solids.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + r); }

    /**
     * Choose where the walk begins and open the view from there, and from a few points along the
     * trails, to the lighthouse: trees that stand in the line are left out.
     */
    _sightlines() {
        const L = this.sites.lighthouse, top = L.y + 14, C = this.land.canopy, spots = [];
        for (const t of this.trails) for (let i = 2; i < t.length - 2; i++) {
            const { x, z } = t[i], h = this.h(x, z), d = Math.hypot(x - L.x, z - L.z); if (h < 2.5 || d < 50 || d > 200) continue;
            let open = true; for (let k = 1; k < 40 && open; k++) { const u = k / 40; if (h + 1.7 + (top - 3 - h - 1.7) * u < this.h(x + (L.x - x) * u, z + (L.z - z) * u) + 0.3) open = false; }
            if (!open) continue;
            const ux = (L.x - x) / d, uz = (L.z - z) / d; let trees = 0; const hit = [];
            for (let c = 0; c < C.length; c += 5) { const s = (C[c] - x) * ux + (C[c + 2] - z) * uz, w = Math.abs((C[c] - x) * uz - (C[c + 2] - z) * ux); if (s > -1 && s < d - 6 && w < C[c + 3] + 1 + s * 0.03 && C[c + 1] + C[c + 4] > h + 1.7 + (top - 9 - h) * s / d) { trees++; hit.push([C[c], C[c + 2]]); } }
            const site = Object.values(this.sites).some((s) => Math.hypot(s.x - x, s.z - z) < 24), slope = this.land._slope(x, z);
            spots.push({ x, z, yaw: Math.atan2(ux, -uz), hit, s: trees * 0.9 + slope * 22 + Math.abs(d - 100) * 0.05 + (site ? 14 : 0) - Math.min(14, h) * 0.5 });
        }
        spots.sort((a, b) => a.s - b.s); this.spawn = spots[0] || null; const kept = [];
        for (const p of spots) { if (kept.length > 5) break; if (p.hit.length > 14 || kept.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 40)) continue; kept.push(p); for (const [x, z] of p.hit) this._clear(x, z, 0.6); }
        if (this.spawn) { const p = this.spawn; this._clear(p.x + Math.sin(p.yaw) * 3.4, p.z - Math.cos(p.yaw) * 3.4, 3.6); }
    }

    _near(x, z) { const c = this.land.canopy; for (let i = 0; i < c.length; i += 5) if (Math.abs(c[i] - x) < 4 && Math.abs(c[i + 2] - z) < 4) return true; return false; }

    /** Remove trees and undergrowth in a circle, with their shade and collision. */
    _clear(x, z, r, wildOnly = false) {
        const { land } = this, wild = wildOnly && (this._wild || (this._wild = new Set(Object.entries(PROTO_ID).filter(([n]) => /^(oak|pine|birch|blossom|cypress|palm|bush|gorse|rock|fern|reed|drift)/.test(n)).map(([, i]) => i)))), hit = (a, b, q = r) => Math.hypot(a - x, b - z) < q, P = [], C = [];
        for (let i = 0; i < land.props.length; i += 6) if (!hit(land.props[i + 1], land.props[i + 3]) || (wild && !wild.has(land.props[i]))) P.push(...land.props.slice(i, i + 6));
        for (let i = 0; i < land.canopy.length; i += 5) if (!hit(land.canopy[i], land.canopy[i + 2])) C.push(...land.canopy.slice(i, i + 5));
        land.props = P; land.canopy = C; land.solids = land.solids.filter((s) => !hit(s.x, s.z)); land.shade = land.shade.filter((s) => !hit(s[0], s[1]));
    }

    _index() {
        this.solidGrid = new Map();
        for (const s of this.land.solids) { const k = Math.floor(s.x / CELL) * 1000 + Math.floor(s.z / CELL); if (!this.solidGrid.has(k)) this.solidGrid.set(k, []); this.solidGrid.get(k).push(s); }
    }

    // ---------- questions ----------
    *solidsNear(x, z) { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = this.solidGrid.get((i + a) * 1000 + j + b); if (l) yield* l; } }
    /** Drips into the cave pool, as [x, z, 0, age] three times over. The same clock drives their sound. */
    drips(t, out = new Float32Array(12)) { const c = this.cavePool, P = 1.7; for (let i = 0; i < 3; i++) { const n = Math.floor(t / P) - i, h = Math.sin(n * 91.7) * 43758.5, g = Math.sin(n * 47.3) * 24634.6, a = (h - Math.floor(h)) * 6.283, r = Math.sqrt(g - Math.floor(g)) * 1.9; out[i * 4] = c.x + Math.sin(a) * r; out[i * 4 + 1] = c.z + Math.cos(a) * r; out[i * 4 + 3] = t - n * P; } return out; }
    solidAt(x, z, r = 0) { for (const s of this.solidsNear(x, z)) if (Math.hypot(s.x - x, s.z - z) < s.r + r) return s; return null; }
    grassAt(x, z) { const s = MAP_N / (LAND_HALF * 2), i = ((x + LAND_HALF) * s) | 0, j = ((z + LAND_HALF) * s) | 0; return i < 0 || j < 0 || i >= MAP_N || j >= MAP_N ? 0 : this.land.grass[j * MAP_N + i]; }

    /** Nearest point of the cave's centre line: { x, y, z, r, i, d }. */
    caveAt(x, z) {
        const P = this.cavePath; let best = null, bd = 1e9;
        for (let i = 0; i < P.length - 1; i++) {
            const a = P[i], b = P[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))), px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz), r = a.r + (b.r - a.r) * t;
            if (d - r < bd) { bd = d - r; best = { x: px, y: a.y + (b.y - a.y) * t, z: pz, r, i: i + t, d }; }
        }
        return best;
    }
    /** How far it is from (x, z) to the rock, going level toward (dx, dz), at knee, waist and eye height. */
    caveWall(x, y, z, dx, dz) {
        const V = this.tunnel.verts, T = this.tunnel.tris, n = this.tunnel.walls; let best = 1e9;
        for (let i = 0; i < n; i++) {
            const t = T[i], A = V[t[0]], B = V[t[1]], C = V[t[2]]; if (Math.abs(A[0] - x) > 13 || Math.abs(A[2] - z) > 13) continue;
            const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2], px = -dz * vy, py = dz * vx - dx * vz, pz = dx * vy, det = ux * px + uy * py + uz * pz; if (det < 1e-9 && det > -1e-9) continue;
            const sx = x - A[0], sz = z - A[2];
            for (const h of [0.75, 1.25, 1.75]) { const sy = y + h - A[1], a = (sx * px + sy * py + sz * pz) / det; if (a < -0.002 || a > 1.002) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, b = (dx * qx + dz * qz) / det; if (b < -0.002 || a + b > 1.002) continue; const l = (vx * qx + vy * qy + vz * qz) / det; if (l > 0.02 && l < best) best = l; }
        }
        return best;
    }
    isInsideCave(p) { const c = this.caveAt(p[0], p[2]); return c.i > 0.4 && c.d < c.r && p[1] > c.y - 1 && p[1] < c.y + c.r + 1.4; }

    buildingContaining(p) {
        for (const type of ['library', 'museum']) { const s = this.sites[type], [lx, lz] = s.local(p[0], p[2]); if (Math.abs(lx) < s.floor.w / 2 && Math.abs(lz) < s.floor.d / 2 && p[1] > s.y - 1 && p[1] < s.y + 7) return { type, ...s }; }
        return null;
    }
    isInsideBuilding(p) { return this.buildingContaining(p) !== null; }

    /** Lamps that matter from here, as a flat list for the shader. */
    lampsFor(p, underground, day) {
        const out = [];
        const add = (l) => out.push(...l);
        if (underground || Math.hypot(this.sites.cave.x - p[0], this.sites.cave.z - p[2]) < 30) {
            const c = this.sites.cave;
            if (underground) add([p[0], p[1] - 0.2, p[2], 0.95, 0.78, 0.56, 0.075]);
            add([c.x - c.dir[0], c.y + 2, c.z - c.dir[1], 1.3 * day + 0.1, 1.35 * day + 0.12, 1.4 * day + 0.2, 0.07]);
            const near = this.caveLamps.map((l) => [Math.hypot(l[0] - p[0], l[2] - p[2]), l]).sort((a, b) => a[0] - b[0]).slice(0, 5); for (const [, l] of near) add(l);
            return { lamps: out, indoor: [0.07, 0.075, 0.1] };
        }
        const [a, b] = ['library', 'museum'].map((n) => this.sites[n]), s = Math.hypot(a.x - p[0], a.z - p[2]) < Math.hypot(b.x - p[0], b.z - p[2]) ? a : b;
        for (const l of s.lamps) { const [x, z] = s.at(l[0], l[2]); add([x, s.y + l[1], z, l[3], l[4], l[5], l[6]]); }
        return { lamps: out, indoor: [0.24 + 0.24 * day, 0.22 + 0.25 * day, 0.2 + 0.26 * day] };
    }

    /** Everything a drawing thread needs, as structured-cloneable data. */
    scene() {
        const { land } = this;
        return { height: land.height, HN, alb: land.alb, grass: land.grass, glow: land.glow, kind: land.kind, wet: land.wet, run: land.run, fall: land.fall, side: land.side, props: new Float32Array(land.props), statics: this.statics, hole: this.hole, canopy: new Float32Array(land.canopy), walls: this.occluders };
    }
}
