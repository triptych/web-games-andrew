/**
 * scene.js — decides what one band of the screen needs drawing and hands it to the rasterizer:
 * terrain in four levels of detail, planted props by distance, buildings, animals, and the grass
 * that grows around the walker. Runs inside each drawing worker.
 */
import { Raster, LAND_HALF, MAP_N } from './raster.js';
import { PROTOS, PROTO_ID } from '../world/protos.js';

const CHUNK = 24, NC = Math.ceil(LAND_HALF * 2 / CHUNK), CELL = 32, NP = (LAND_HALF * 2) / CELL;
const SUBDIV = [24, 12, 6, 3], SKIRT = [0.5, 0.8, 1.6, 3];

// How far each kind of prop is drawn, and where its detail drops. Small things shrink away over the
// last fifth of their range instead of popping.
const RANGE = {};
PROTOS.forEach((p, i) => {
    const n = p.name.replace(/\d+$/, '');
    RANGE[i] = { near: ['oak', 'birch', 'blossom'].includes(n) ? 24 : n.startsWith('pine') ? 21 : 15, tree: ['oak', 'pine', 'birch', 'blossom', 'cypress', 'palm'].includes(n), far: { fern: 62, flowers: 72, shroom: 34, shell: 26, reed: 80, bush: 150, gorse: 170, rock: 260, log: 110, drift: 90, grave: 170, hedge: 220, bench: 130, lamp: 180, sign: 120, cairn: 130, slab: 90, fence: 190, dry: 230, wall: 330, column: 330, stone: 400 }[n] || 700, soft: ['fern', 'flowers', 'shroom', 'shell', 'reed', 'bush', 'gorse', 'drift', 'log', 'rock'].includes(n), ground: ['fern', 'flowers', 'reed', 'shroom', 'shell'].includes(n) };
});

export class Scene {
    constructor(s) {
        this.r = new Raster();
        this.land = { height: s.height, HN: s.HN, alb: s.alb, grass: s.grass, glow: s.glow, kind: s.kind, wet: s.wet, run: s.run, fall: s.fall, side: s.side, light: new Uint8Array(MAP_N * MAP_N).fill(150) };
        this.r.land = this.land;
        this.statics = s.statics; this.hole = s.hole;
        this.chunks = new Array(NC * NC * 4);
        this.span = new Float32Array(NC * NC * 2);
        for (let c = 0; c < NC * NC; c++) {
            let lo = 1e9, hi = -1e9; const x0 = (c % NC) * CHUNK, z0 = ((c / NC) | 0) * CHUNK;
            for (let j = 0; j <= CHUNK; j++) for (let i = 0; i <= CHUNK; i++) { const h = s.height[Math.min(s.HN - 1, z0 + j) * s.HN + Math.min(s.HN - 1, x0 + i)]; if (h < lo) lo = h; if (h > hi) hi = h; }
            this.span[c * 2] = lo; this.span[c * 2 + 1] = hi;
        }
        // Bucket the props into cells so a whole cell can be skipped at once.
        this.cells = Array.from({ length: NP * NP }, () => []);
        const p = s.props;
        for (let i = 0; i < p.length; i += 6) { const cx = Math.floor((p[i + 1] + LAND_HALF) / CELL), cz = Math.floor((p[i + 3] + LAND_HALF) / CELL); if (cx >= 0 && cz >= 0 && cx < NP && cz < NP) this.cells[cz * NP + cx].push(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5]); }
        this.cells = this.cells.map((c) => { const a = new Float32Array(c); let lo = 1e9, hi = -1e9; for (let i = 0; i < a.length; i += 6) { lo = Math.min(lo, a[i + 2]); hi = Math.max(hi, a[i + 2]); } return { a, y: (lo + hi) / 2, r: Math.hypot(CELL * 0.71 + 3, (hi - lo) / 2 + 9) }; });
    }

    _texel(x, z) { const s = MAP_N / (LAND_HALF * 2), i = ((x + LAND_HALF) * s) | 0, j = ((z + LAND_HALF) * s) | 0; return i < 0 || j < 0 || i >= MAP_N || j >= MAP_N ? 0 : j * MAP_N + i; }

    /** Terrain patch. Skirts hang from its edges so neighbours of another detail never show a crack. */
    _chunk(c, lod) {
        const k = c * 4 + lod;
        if (this.chunks[k]) return this.chunks[k];
        const n = SUBDIV[lod], st = CHUNK / n, x0 = (c % NC) * CHUNK, z0 = ((c / NC) | 0) * CHUNK, { height: H, HN } = this.land, v = [], t = [];
        const at = (i, j, d = 0) => { const gx = Math.min(HN - 1, x0 + i * st), gz = Math.min(HN - 1, z0 + j * st); v.push(gx - LAND_HALF, H[gz * HN + gx] - d, gz - LAND_HALF); return v.length / 3 - 1; };
        for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) at(i, j);
        const [hx, hz, dx, dz] = this.hole, y = (q) => v[q * 3 + 1];
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
            const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1;
            const px = x0 + (i + 0.5) * st - LAND_HALF - hx, pz = z0 + (j + 0.5) * st - LAND_HALF - hz, s = px * dx + pz * dz, w = Math.abs(px * dz - pz * dx);
            if (lod < 2 && s > -0.4 && s < 3.4 && w < 2.7) continue;               // the cave mouth
            if (Math.abs(y(a) - y(e)) <= Math.abs(y(b) - y(d))) t.push(a, e, b, a, d, e); else t.push(a, d, b, b, d, e);
        }
        const edge = (p, q) => {
            // No skirt across the cave mouth, or it stands there like a post.
            { const px = (v[p * 3] + v[q * 3]) / 2 - hx, pz = (v[p * 3 + 2] + v[q * 3 + 2]) / 2 - hz, s = px * dx + pz * dz; if (s > -2 && s < 5 && Math.abs(px * dz - pz * dx) < 3.6) return; }
            const s = SKIRT[lod], i = v.length / 3; v.push(v[p * 3], v[p * 3 + 1] - s, v[p * 3 + 2], v[q * 3], v[q * 3 + 1] - s, v[q * 3 + 2]); t.push(p, q, i, q, i + 1, i); };
        for (let i = 0; i < n; i++) { edge(i, i + 1); edge(n * (n + 1) + i + 1, n * (n + 1) + i); edge((i + 1) * (n + 1), i * (n + 1)); edge(i * (n + 1) + n, (i + 1) * (n + 1) + n); }
        const nt = t.length / 3, lo = this.span[c * 2], hi = this.span[c * 2 + 1];
        const nrm = new Float32Array(nt * 3); for (let i = 0; i < nt; i++) nrm[i * 3 + 1] = 1;
        return this.chunks[k] = { pos: new Float32Array(v), sway: null, idx: new Uint32Array(t), nrm, col: new Uint32Array(nt), mat: new Uint8Array(nt).fill(1), nv: v.length / 3, nt, cx: x0 + 12 - LAND_HALF, cy: (lo + hi) / 2, cz: z0 + 12 - LAND_HALF, r: Math.hypot(17, (hi - lo) / 2 + 1) };
    }

    draw(f, out) {
        const { r, land } = this, { cam, env } = f, t = env.t, { x: X, y: Y, z: Z } = cam;
        r.setBand(f.W, f.H, f.y0, f.y1);
        r.begin(cam, f.fov, env);
        const under = env.under, q = f.detail, gust = 0.13 + 0.09 * Math.sin(t * 0.31) + env.mist * -0.05;
        const lampK = under ? 0 : env.night * 0.0062;
        this.lampK = lampK; r.lamp = 0;
        // Whatever you are standing in or beside comes first: it hides the most.
        const later = this.later || (this.later = []); later.length = 0;
        for (const s of this.statics) {
            if (under && Math.hypot(s.x - X, s.z - Z) > 90 && s.x !== 0) continue;
            if (s.x !== 0 && Math.hypot(s.x - X, s.z - Z) < 16) r.draw(s.mesh, s.x, s.y, s.z, s.rot, s.s || 1); else later.push(s);
        }
        const ccx = Math.floor((X + LAND_HALF) / CHUNK), ccz = Math.floor((Z + LAND_HALF) / CHUNK);
        // Front to back, so the near hillside hides what is behind it before any pixel is written twice.
        r.markTiles();
        for (let ring = 0; ring < NC; ring++) {
            if (ring === 2 || ring === 4) r.markTiles();
            const reach = (ring - 1) * CHUNK; if (reach > f.far || (under && !f.mouth && ring > 1)) break;
            for (let j = ccz - ring; j <= ccz + ring; j++) { if (j < 0 || j >= NC) continue; const side = Math.abs(j - ccz) === ring; for (let i = ccx - ring; i <= ccx + ring; i += side ? 1 : Math.max(1, ring * 2)) {
                if (i < 0 || i >= NC) continue;
                const c = j * NC + i, lo = this.span[c * 2], hi = this.span[c * 2 + 1];
                if (hi < -4.5) continue;
                const px = i * CHUNK + 12 - LAND_HALF, pz = j * CHUNK + 12 - LAND_HALF;
                if (!r.sees(px, (lo + hi) / 2, pz, Math.hypot(17, (hi - lo) / 2 + 1)) || (ring && r.hidden(px, (lo + hi) / 2, pz, Math.hypot(17, (hi - lo) / 2 + 1)))) continue;
                const d = Math.hypot(px - X, pz - Z), hole = Math.hypot(px - this.hole[0], pz - this.hole[1]) < 22;
                r.draw(this._chunk(c, d < 24 * q || hole && d < 90 ? 0 : d < 84 * q || hole ? 1 : d < 190 * q ? 2 : 3), 0, 0, 0);
            } }
        }
        r.markTiles();
        for (const s of later) { const m = s.mesh, k = s.s || 1, c = Math.cos(s.rot), n = Math.sin(s.rot); if (!r.hidden((m.cx * c + m.cz * n) * k + s.x, m.cy * k + s.y, (m.cz * c - m.cx * n) * k + s.z, m.r * k)) r.draw(m, s.x, s.y, s.z, s.rot, k); }
        r.markTiles();
        // Animals and loose things, nearest first where it matters little: just draw them.
        const D = f.dyn;
        for (let i = 0; i < D.length; i += 6) { const m = PROTOS[D[i]].lod[0], k = this._texel(D[i + 1], D[i + 3]); r.lamp = land.glow[k] * lampK; r.draw(m, D[i + 1], D[i + 2], D[i + 3], D[i + 4], D[i + 5], under ? 1 : Math.min(1, land.light[k] / 150)); }
        r.lamp = 0;
        if (!under || f.mouth) { this._props(f, gust); this._grass(f, gust); }
        
        r.shade(out);
        return r.nt;
    }

    _props(f, gust, cap = 1e9) {
        const { r, land } = this, { x: X, z: Z } = f.cam, t = f.env.t, q = f.detail;
        for (let c = 0; c < this.cells.length; c++) {
            const cell = this.cells[c], a = cell.a; if (!a.length) continue;
            const cx = (c % NP + 0.5) * CELL - LAND_HALF, cz = (((c / NP) | 0) + 0.5) * CELL - LAND_HALF, cd = Math.hypot(cx - X, cz - Z) - 26;
            if (cd > f.far || cd > cap || !r.sees(cx, cell.y, cz, cell.r) || r.hidden(cx, cell.y, cz, cell.r)) continue;
            for (let i = 0; i < a.length; i += 6) {
                const id = a[i], R = RANGE[id], x = a[i + 1], y = a[i + 2], z = a[i + 3], d = Math.hypot(x - X, z - Z), far = R.soft ? R.far * q : R.far;
                if (d > far) continue;
                let s = a[i + 5];
                if (R.soft && d > far * 0.8) s *= (far - d) / (far * 0.2);
                const L = PROTOS[id].lod, m = L[Math.min(L.length - 1, R.tree ? (d < R.near * q * (0.86 + (i * 0.618 % 1) * 0.28) ? 0 : d < 56 * q * (0.86 + (i * 0.381 % 1) * 0.28) ? 1 : 2) : d < 26 ? 0 : d < 80 ? 1 : 2)];
                if (d > 9) { const h = m.cy * s; if (!r.sees(x, y + h, z, m.r * s + 0.3) || r.hidden(x, y + h, z, m.r * s + 0.3)) continue; }
                const k = this._texel(x, z);
                let sun = 1; if (R.ground) sun = land.light[k] / 222; else if (!R.tree) sun = 0.35 + land.light[k] / 260;
                const w = gust * (1.1 + Math.sin(t * 1.9 + x * 0.25 + z * 0.18) + 0.4 * Math.sin(t * 4.7 + x * 1.3));
                r.lamp = land.glow[k] * this.lampK * (R.tree ? 0.6 : 1);
                r.draw(m, x, y, z, a[i + 4], s, sun > 1 ? 1 : sun, R.ground ? land.alb[k] | 0x1000000 : 0, w, w * 0.6);
            }
        }
    }

    /** Grass is not stored: every 0.8 m square works out its own tuft from a hash of its position. */
    _grass(f, gust) {
        const { r, land } = this, { x: X, z: Z } = f.cam, t = f.env.t, R = 27 * f.detail + 5, C = 0.8, g1 = PROTO_ID.grass1;
        const { height: H, HN, grass, alb, light } = land;
        const i0 = Math.floor((X - R) / C), i1 = Math.ceil((X + R) / C), j0 = Math.floor((Z - R) / C), j1 = Math.ceil((Z + R) / C);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
            const x = (i + (h & 255) / 255) * C, z = (j + ((h >> 8) & 255) / 255) * C, dx = x - X, dz = z - Z, d2 = dx * dx + dz * dz;
            if (d2 > R * R) continue;
            const u = x + LAND_HALF, v = z + LAND_HALF, a = u | 0, b = v | 0; if (a < 0 || b < 0 || a >= HN - 1 || b >= HN - 1) continue;
            const k = this._texel(x, z), den = grass[k];
            if (den < 40 || ((h >> 16) & 255) > den * 1.15) continue;
            const p = u - a, q = v - b, o = b * HN + a, y = (H[o] * (1 - p) + H[o + 1] * p) * (1 - q) + (H[o + HN] * (1 - p) + H[o + HN + 1] * p) * q;
            if (!r.sees(x, y + 0.2, z, 0.6)) continue;
            const d = Math.sqrt(d2), s = (0.7 + ((h >> 5) & 127) / 150) * (0.55 + den / 460) * (d > R * 0.6 ? (R - d) / (R * 0.4) : 1);
            if (s < 0.12) continue;
            if (d > 6 && r.hidden(x, y + 0.2, z, 0.5)) continue;
            const w = gust * (1.4 + Math.sin(t * 2.1 + x * 0.35 + z * 0.22) + 0.6 * Math.sin(t * 5.3 + x * 2 + z)), c = alb[k], e = 0.92 + ((h >> 20) & 63) / 210;
            const cr = Math.min(255, (c & 255) * e), cg = Math.min(255, ((c >> 8) & 255) * e * 1.05), cb = Math.min(255, ((c >> 16) & 255) * e * 0.9);
            const lod = PROTOS[g1 + GSTEP * (h & 3)].lod;
            r.lamp = land.glow[k] * this.lampK;
            r.draw(lod[d < R * 0.45 ? 0 : 1], x, y, z, 0, s, light[k] / 222, cr | (cg << 8) | (cb << 16) | 0x1000000, w, w * 0.6);
        }
    }
}
const GSTEP = PROTO_ID.grass2 - PROTO_ID.grass1;
