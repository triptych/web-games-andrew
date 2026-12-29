/**
 * raster.js — the software rasterizer. No WebGL: every pixel is computed here in JavaScript.
 *
 * A frame has two passes:
 *   1. Visibility. Each triangle is scan-converted into two buffers: 1/z (nearest wins) and the
 *      triangle's index. Nothing is coloured yet, so overdraw costs one compare per pixel.
 *   2. Shading. Each pixel is coloured exactly once, from the triangle it ended up with and its
 *      world position (rebuilt from depth). That is what pays for per-pixel water, fog, ground
 *      texture, cloud shadows and sky.
 *
 * One Raster draws one horizontal band of the screen, so several workers can share a frame
 * (see renderer.js). It knows nothing about workers or the DOM.
 */

import { NOISE, NOISE_MASK, NOISE_SHIFT, CLOUD, CLOUD_MASK, CLOUD_SHIFT, WAVE_X, WAVE_Z, STARS } from './textures.js';

export const MAT = {
    FLAT: 0,     // sunlit, faint grain
    GROUND: 1,   // terrain: colour, light and grass detail come from the land maps
    LEAF: 2,     // foliage: mottled, lets some sun through
    BLADE: 3,    // grass and flowers: two-sided, lit like the ground they stand on
    STREAM: 4,   // running water on a slope
    GLOW: 5,     // emits its own colour
    INDOOR: 6,   // no sun: lamps only
    ROCK: 7,     // strong grain
    WINDOW: 8,   // reflects sky by day, glows by night
    CAVE: 9,     // no sun: the walker's lantern and the crystals
    SOFT: 10,    // small props: sun taken from the ground's shadow map
};
const TWO_SIDED = new Uint8Array(16);
TWO_SIDED[MAT.BLADE] = TWO_SIDED[MAT.STREAM] = 1;

const NEAR = 0.12;
export const LAND_HALF = 320;          // the land maps cover -320..320 on both axes
export const MAP_N = 1024;             // texels per side
const MAP_S = MAP_N / (LAND_HALF * 2);

/** Turn a { verts, tris } mesh into flat typed arrays with per-face normals and bounds. */
export function compileMesh(m) {
    const nv = m.verts.length, nt = m.tris.length;
    const pos = new Float32Array(nv * 3), sway = new Float32Array(nv);
    let cx = 0, cy = 0, cz = 0, hasSway = false;
    for (let i = 0; i < nv; i++) {
        const v = m.verts[i];
        pos[i * 3] = v[0]; pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[2];
        if (v[3]) { sway[i] = v[3]; hasSway = true; }
        cx += v[0]; cy += v[1]; cz += v[2];
    }
    cx /= nv || 1; cy /= nv || 1; cz /= nv || 1;
    let r = 0;
    for (let i = 0; i < nv; i++) r = Math.max(r, Math.hypot(pos[i * 3] - cx, pos[i * 3 + 1] - cy, pos[i * 3 + 2] - cz));
    const idx = new Uint32Array(nt * 3), nrm = new Float32Array(nt * 3), col = new Uint32Array(nt), mat = new Uint8Array(nt);
    for (let t = 0; t < nt; t++) {
        const [a, b, c, k, mt] = m.tris[t];
        idx[t * 3] = a; idx[t * 3 + 1] = b; idx[t * 3 + 2] = c;
        const A = m.verts[a], B = m.verts[b], C = m.verts[c];
        const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
        nrm[t * 3] = nx / l; nrm[t * 3 + 1] = ny / l; nrm[t * 3 + 2] = nz / l;
        const q = (v) => (v < 0 ? 0 : v > 255 ? 255 : v) | 0;
        col[t] = q(k[0]) | (q(k[1]) << 8) | (q(k[2]) << 16);
        mat[t] = mt ?? m.mat ?? 0;
    }
    return { pos, sway: hasSway ? sway : null, idx, nrm, col, mat, cx, cy, cz, r, nv, nt };
}

/** Roll off the highlights, dither, and pack to ABGR. */
function pack(r, g, b, di) {
    r += di; g += di; b += di;
    if (r > 225) r = 225 + (r - 225) * 0.32; if (g > 225) g = 225 + (g - 225) * 0.32; if (b > 225) b = 225 + (b - 225) * 0.32;
    return 0xff000000 | ((b > 255 ? 255 : b < 0 ? 0 : b) << 16) | ((g > 255 ? 255 : g < 0 ? 0 : g) << 8) | (r > 255 ? 255 : r < 0 ? 0 : r);
}

export class Raster {
    constructor() {
        this.cap = 1 << 16;
        this._alloc(this.cap);
        this.VX = new Float32Array(4096); this.VY = new Float32Array(4096); this.VZ = new Float32Array(4096);
        this.SX = new Float32Array(4096); this.SY = new Float32Array(4096); this.SW = new Float32Array(4096);
        this.land = null;
        this.lamp = 0;                         // lamplight falling on whatever is drawn next
        this.W = this.H = 0;
        this.clip = new Float32Array(12);
    }

    _alloc(n) {
        const g = (T, old) => { const a = new T(n); if (old) a.set(old); return a; };
        this.tCol = g(Uint32Array, this.tCol); this.tMat = g(Uint8Array, this.tMat);
        this.tSun = g(Float32Array, this.tSun); this.tLamp = g(Float32Array, this.tLamp); this.tAmb = g(Float32Array, this.tAmb);
        this.cap = n;
    }

    /** Full frame W×H; this raster owns rows y0..y1. */
    setBand(W, H, y0, y1) {
        const n = W * (y1 - y0);
        if (!this.zb || this.zb.length < n) { this.zb = new Float32Array(n); this.ib = new Uint32Array(n); }
        if (this.W !== W) { this.fogR = new Float32Array(W); this.fogG = new Float32Array(W); this.fogB = new Float32Array(W); }
        this.W = W; this.H = H; this.y0 = y0; this.y1 = y1; this.n = n;
    }

    begin(cam, fov, env) {
        this.zb.fill(0, 0, this.n); this.ib.fill(0, 0, this.n);
        this.nt = 1;
        this.env = env;
        const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
        this.cx = cam.x; this.cy = cam.y; this.cz = cam.z;
        this.Fx = sy * cp; this.Fy = sp; this.Fz = -cy * cp;
        this.Rx = cy; this.Rz = sy;
        this.Ux = -sy * sp; this.Uy = cp; this.Uz = cy * sp;
        this.f = this.H / 2 / Math.tan(fov / 2);
        // Side and band planes as slopes, with the length needed to compare against a radius.
        this.hS = this.W / 2 / this.f; this.hL = Math.hypot(1, this.hS);
        this.tT = (this.H / 2 - this.y0) / this.f; this.tTL = Math.hypot(1, this.tT);
        this.tB = (this.H / 2 - this.y1) / this.f; this.tBL = Math.hypot(1, this.tB);
    }

    /** Is a world-space sphere in this band's slice of the view? Leaves its depth in this.sz. */
    sees(x, y, z, r) {
        x -= this.cx; y -= this.cy; z -= this.cz;
        const Z = x * this.Fx + y * this.Fy + z * this.Fz;
        this.sz = Z;
        if (Z < NEAR - r) return false;
        const X = x * this.Rx + z * this.Rz;
        if ((X < 0 ? -X : X) - this.hS * Z > r * this.hL) return false;
        const Y = x * this.Ux + y * this.Uy + z * this.Uz;
        return Y - this.tT * Z <= r * this.tTL && this.tB * Z - Y <= r * this.tBL;
    }

    /** For every 16×16 tile, note the farthest thing drawn so far. Anything behind that is hidden. */
    markTiles() {
        const { W, zb } = this, rows = this.y1 - this.y0, tw = this.tw = (W + 15) >> 4, th = this.th = (rows + 15) >> 4;
        if (!this.tiles || this.tiles.length < tw * th) this.tiles = new Float32Array(tw * th);
        const T = this.tiles;
        for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
            const x1 = Math.min(W, i * 16 + 16), y1 = Math.min(rows, j * 16 + 16); let m = 1e9;
            for (let y = j * 16; y < y1 && m > 0; y++) for (let o = y * W + i * 16, e = y * W + x1; o < e; o++) if (zb[o] < m) m = zb[o];
            T[j * tw + i] = m;
        }
    }

    /** Is this sphere (already accepted by sees) wholly behind what markTiles() saw? */
    hidden(x, y, z, r) {
        x -= this.cx; y -= this.cy; z -= this.cz;
        const n = x * this.Fx + y * this.Fy + z * this.Fz - r; if (n < 1) return false;
        const w = 1 / n, k = this.f * w, X = x * this.Rx + z * this.Rz, Y = x * this.Ux + y * this.Uy + z * this.Uz, { tw, th, tiles } = this;
        const cx = this.W / 2, cy = this.H / 2 - this.y0;
        let i0 = (cx + (X - r) * (X > r ? this.f / (n + 2 * r) : k)) >> 4, i1 = (cx + (X + r) * (X + r > 0 ? k : this.f / (n + 2 * r))) >> 4, j0 = (cy - (Y + r) * (Y + r > 0 ? k : this.f / (n + 2 * r))) >> 4, j1 = (cy - (Y - r) * (Y > r ? this.f / (n + 2 * r) : k)) >> 4;
        if (i0 < 0) i0 = 0; if (j0 < 0) j0 = 0; if (i1 >= tw) i1 = tw - 1; if (j1 >= th) j1 = th - 1;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (tiles[j * tw + i] < w) return false;
        return true;
    }

    /**
     * Draw one instance of a compiled mesh.
     * `sun` scales direct light (a prop in the shade passes less); `tint` overrides the colour of
     * BLADE faces so grass matches the ground; `wx, wz` is the wind push on swaying verts.
     */
    draw(m, ox, oy, oz, rot = 0, s = 1, sun = 1, tint = 0, wx = 0, wz = 0) {
        const c = rot ? Math.cos(rot) : 1, n = rot ? Math.sin(rot) : 0;
        if (!this.sees((m.cx * c + m.cz * n) * s + ox, m.cy * s + oy, (m.cz * c - m.cx * n) * s + oz, m.r * s)) return;
        const nv = m.nv;
        if (this.VX.length < nv) for (const k of ['VX', 'VY', 'VZ', 'SX', 'SY', 'SW']) this[k] = new Float32Array(nv * 2);
        const { VX, VY, VZ, SX, SY, SW, Fx, Fy, Fz, Rx, Rz, Ux, Uy, Uz, f } = this;
        const pos = m.pos, sw = m.sway, hw = this.W / 2, hh = this.H / 2 - this.y0;
        ox -= this.cx; oy -= this.cy; oz -= this.cz;
        for (let i = 0, j = 0; i < nv; i++, j += 3) {
            const a = pos[j], b = pos[j + 2];
            let x = (a * c + b * n) * s + ox, z = (b * c - a * n) * s + oz;
            const y = pos[j + 1] * s + oy;
            if (sw !== null) { x += sw[i] * wx; z += sw[i] * wz; }
            const Z = x * Fx + y * Fy + z * Fz;
            VX[i] = x * Rx + z * Rz; VY[i] = x * Ux + y * Uy + z * Uz; VZ[i] = Z;
            if (Z >= NEAR) { const w = 1 / Z; SW[i] = w; SX[i] = hw + VX[i] * w * f; SY[i] = hh - VY[i] * w * f; }
        }
        // Rotate the sun into the mesh's space instead of rotating every normal.
        const L = this.env.sun, lx = L[0] * c - L[2] * n, ly = L[1], lz = L[0] * n + L[2] * c;
        const { idx, nrm, col, mat } = m;
        for (let t = 0, j = 0; t < m.nt; t++, j += 3) {
            const a = idx[j], b = idx[j + 1], d = idx[j + 2];
            const za = VZ[a], zb = VZ[b], zd = VZ[d];
            const ia = za >= NEAR, ib = zb >= NEAR, id = zd >= NEAR;
            if (!ia && !ib && !id) continue;
            if (this.nt >= this.cap) this._alloc(this.cap * 2);
            const mt = mat[t], k = this.nt;
            let front;
            if (ia && ib && id) front = this._fill(SX[a], SY[a], SW[a], SX[b], SY[b], SW[b], SX[d], SY[d], SW[d], k, TWO_SIDED[mt]);
            else front = this._clipFill(a, b, d, k, TWO_SIDED[mt]);
            if (front === 0) continue;
            const ny = nrm[j + 1] * front;
            const l = (nrm[j] * lx + nrm[j + 2] * lz) * front + ny * ly;
            this.tMat[k] = mt;
            this.tCol[k] = tint !== 0 && mt === MAT.BLADE && col[t] === 0 ? tint : col[t];
            if (mt === MAT.LEAF) this.tSun[k] = (l * 0.5 + 0.46) * sun;           // light wraps through leaves
            else if (mt === MAT.BLADE) this.tSun[k] = 0.85 * sun;
            else this.tSun[k] = l > 0 ? l * sun : 0;
            this.tAmb[k] = 0.8 + 0.2 * ny;
            this.tLamp[k] = this.lamp;
            this.nt++;
        }
    }

    _clipFill(a, b, c, k, two) {
        const { VX, VY, VZ, clip, f } = this, hw = this.W / 2, hh = this.H / 2 - this.y0;
        const v = [a, b, c];
        let n = 0;
        for (let i = 0; i < 3; i++) {
            const p = v[i], q = v[(i + 1) % 3], zp = VZ[p], zq = VZ[q];
            if (zp >= NEAR) { const w = 1 / zp; clip[n++] = hw + VX[p] * w * f; clip[n++] = hh - VY[p] * w * f; clip[n++] = w; }
            if ((zp >= NEAR) !== (zq >= NEAR)) {
                const t = (NEAR - zp) / (zq - zp), w = 1 / NEAR;
                clip[n++] = hw + (VX[p] + (VX[q] - VX[p]) * t) * w * f; clip[n++] = hh - (VY[p] + (VY[q] - VY[p]) * t) * w * f; clip[n++] = w;
            }
        }
        let r = this._fill(clip[0], clip[1], clip[2], clip[3], clip[4], clip[5], clip[6], clip[7], clip[8], k, two);
        if (n === 12) r = this._fill(clip[0], clip[1], clip[2], clip[6], clip[7], clip[8], clip[9], clip[10], clip[11], k, two) || r;
        return r;
    }

    /** Scan-convert into the visibility buffer. Returns 1 (front), -1 (back, two-sided) or 0 (nothing drawn). */
    _fill(ax, ay, aw, bx, by, bw, cx, cy, cw, id, two) {
        const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        if (area === 0 || (area > 0 && !two)) return 0;
        const W = this.W, rows = this.y1 - this.y0;
        let lo = ay < by ? ay : by; if (cy < lo) lo = cy;
        let hi = ay > by ? ay : by; if (cy > hi) hi = cy;
        if (hi < 0.5 || lo > rows) return 0;
        let y = Math.ceil(lo - 0.5); if (y < 0) y = 0;
        let yE = Math.ceil(hi - 0.5); if (yE > rows) yE = rows;
        if (y >= yE) return 0;
        const xl = ax < bx ? (ax < cx ? ax : cx) : (bx < cx ? bx : cx), xh = ax > bx ? (ax > cx ? ax : cx) : (bx > cx ? bx : cx);
        if (xh < 0.5 || xl > W || Math.ceil(xl - 0.5) >= Math.ceil(xh - 0.5)) return 0;
        const inv = 1 / area;
        const dwx = ((bw - aw) * (cy - ay) - (cw - aw) * (by - ay)) * inv;
        const dwy = ((cw - aw) * (bx - ax) - (bw - aw) * (cx - ax)) * inv;
        // Order by y so the long edge is t→b and m is the bend.
        let tx = ax, ty = ay, mx = bx, my = by, ex = cx, ey = cy, q;
        if (my < ty) { q = tx; tx = mx; mx = q; q = ty; ty = my; my = q; }
        if (ey < my) { q = mx; mx = ex; ex = q; q = my; my = ey; ey = q; if (my < ty) { q = tx; tx = mx; mx = q; q = ty; ty = my; my = q; } }
        const kL = (ex - tx) / (ey - ty), k1 = my > ty ? (mx - tx) / (my - ty) : 0, k2 = ey > my ? (ex - mx) / (ey - my) : 0;
        const zb = this.zb, ib = this.ib;
        const w0 = aw + (0.5 - ax) * dwx + (0.5 - ay) * dwy;
        let any = 0;
        for (; y < yE; y++) {
            const yc = y + 0.5;
            let l = tx + (yc - ty) * kL, r = yc < my ? tx + (yc - ty) * k1 : mx + (yc - my) * k2;
            if (l > r) { const s = l; l = r; r = s; }
            let x = Math.ceil(l - 0.5); if (x < 0) x = 0;
            let xE = Math.ceil(r - 0.5); if (xE > W) xE = W;
            if (x >= xE) continue;
            let w = w0 + x * dwx + y * dwy, o = y * W + x;
            const oE = o + xE - x;
            for (; o < oE; o++, w += dwx) if (w > zb[o]) { zb[o] = w; ib[o] = id; }
            any = 1;
        }
        return any === 0 ? 0 : area < 0 ? 1 : -1;
    }

    /**
     * Colour every pixel of the band into `out` (Uint32, ABGR).
     *
     * Each row is split into runs of the same kind of thing — sky, sea, ground, everything else —
     * and each kind has its own small loop. One loop that handled all four was twice as slow:
     * the JIT cannot keep that many values in registers.
     */
    shade(out) {
        const { W, H, y0, y1, f, zb, ib, tMat, env, fogR, fogG, fogB } = this;
        const hw = W / 2, [HR, HG, HB] = env.horizon, [GR, GG, GB] = env.glowCol, [lx, , lz] = env.sun;
        const dry = env.under || this.cy < env.sea;
        // The haze takes the colour of the horizon behind it, warmer toward the sun.
        const sh = Math.hypot(lx, lz) || 1, gl = env.glow;
        for (let x = 0; x < W; x++) {
            const sX = (x + 0.5 - hw) / f, dx = this.Fx + this.Rx * sX, dz = this.Fz + this.Rz * sX;
            const c = (dx * lx + dz * lz) / (sh * (Math.hypot(dx, dz) || 1)), g = c > 0 ? c * c * c * gl : 0;
            fogR[x] = HR + (GR - HR) * g; fogG[x] = HG + (GG - HG) * g; fogB[x] = HB + (GB - HB) * g;
        }
        this.out = out;
        for (let y = y0, row = 0; y < y1; y++, row += W) {
            const sY = (H / 2 - (y + 0.5)) / f;
            const bx = this.Fx + this.Ux * sY, by = this.Fy + this.Uy * sY, bz = this.Fz + this.Uz * sY;
            const seaD = by < -1e-5 && !dry ? (env.sea - this.cy) / by : 1e9;   // depth at which this row meets the sea
            const seaW = seaD < 4000 ? 1 / seaD : 0, back = seaW > 0 ? 3 : 2;
            this.dith = (y & 1) * 0.5;
            let x = 0;
            while (x < W) {
                const o = row + x, id = ib[o], k = id === 0 || zb[o] <= seaW ? back : tMat[id] === 1 ? 0 : 1;
                let e = x + 1;
                if (k >= 2) while (e < W && (ib[row + e] === 0 || zb[row + e] <= seaW)) e++;
                else if (k === 0) while (e < W && zb[row + e] > seaW && tMat[ib[row + e]] === 1) e++;
                else while (e < W && zb[row + e] > seaW && tMat[ib[row + e]] !== 1) e++;
                if (k === 0) this._ground(row, x, e, bx, by, bz);
                else if (k === 1) this._things(row, x, e, bx, by, bz);
                else if (k === 2) this._sky(row, x, e, bx, by, bz);
                else this._sea(row, x, e, bx, by, bz, seaD);
                x = e;
            }
        }
        this._soften(out);
    }

    _ground(row, x, xe, bx, by, bz) {
        const { out, zb, f, cx, cz, Rx, Rz, fogR, fogG, fogB, env, dith } = this, { alb, light, glow } = this.land;
        const hw = this.W / 2, AR = env.amb[0], AG = env.amb[1], AB = env.amb[2], SR = env.sunCol[0], SG = env.sunCol[1], SB = env.sunCol[2];
        const night = env.night * 0.0062, cover = env.cover, fogK = env.fogK, clx = env.t * 0.605 + env.sun[0] * 60, clz = env.t * 0.3025 + env.sun[2] * 60, near = env.inside || env.under ? 20 : 0;
        for (let o = row + x; x < xe; x++, o++) {
            const sX = (x + 0.5 - hw) / f, d = 1 / zb[o], wx = cx + (bx + Rx * sX) * d, wz = cz + (bz + Rz * sX) * d;
            // The colour map is ~0.6 m a texel. Pushing the lookup about with noise turns its squares
            // into ragged natural edges; each coarser noise is jittered by the finer one.
            let n0 = 0, nb = 0;
            if (d < 48) { const i = (wx * 24) & NOISE_MASK, j = (wz * 24) & NOISE_MASK; n0 = NOISE[i | (j << NOISE_SHIFT)]; nb = NOISE[j | ((i ^ 85) << NOISE_SHIFT)]; }
            const n1 = NOISE[((wx * 4.3 + n0 * 2.5) & NOISE_MASK) | (((wz * 4.3 + nb * 2.5) & NOISE_MASK) << NOISE_SHIFT)];
            const u = (wx + n0 * 0.62 + n1 * 0.3 + LAND_HALF) * MAP_S, v = (wz + nb * 0.62 - n1 * 0.3 + LAND_HALF) * MAP_S;
            const k = u >= 0 && v >= 0 && u < MAP_N && v < MAP_N ? (v | 0) * MAP_N + (u | 0) : 0, p = alb[k];
            const gr = 1 + (d < 60 ? (n0 * 0.19 + n1 * 0.12) * (1 - d / 60) : 0) + n1 * 0.07;
            let sun = light[k] * 0.0043;
            const c = CLOUD[((wx * 0.55 + clx) & CLOUD_MASK) | (((wz * 0.55 + clz) & CLOUD_MASK) << CLOUD_SHIFT)] - cover;
            if (c > 0) sun *= 1 - (c > 0.16 ? 0.55 : c * 3.44);
            const q0 = glow[k] * night, pr = (p & 255) * gr, pg = ((p >> 8) & 255) * gr, pb = ((p >> 16) & 255) * gr;
            let r = pr * (AR + SR * sun + q0 * 1.15), g = pg * (AG + SG * sun + q0 * 0.8), b = pb * (AB + SB * sun + q0 * 0.4);
            if (d > near) { const q = d * fogK, h = 1 - 1 / (1 + q * q * (1 + q)); r += (fogR[x] - r) * h; g += (fogG[x] - g) * h; b += (fogB[x] - b) * h; }
            out[o] = pack(r, g, b, dith + (x & 1) * 0.25);
        }
    }

    _things(row, x, xe, bx, by, bz) {
        const { out, zb, ib, tCol, tMat, tSun, tAmb, tLamp, f, cx, cy, cz, Rx, Rz, fogR, fogG, fogB, env, dith } = this;
        const hw = this.W / 2, AR = env.amb[0], AG = env.amb[1], AB = env.amb[2], SR = env.sunCol[0], SG = env.sunCol[1], SB = env.sunCol[2];
        const night = env.night, cover = env.cover, fogK = env.fogK, T = env.t, near = env.inside || env.under ? 20 : 0;
        const clx = T * 0.605 + env.sun[0] * 60, clz = T * 0.3025 + env.sun[2] * 60;
        for (let o = row + x; x < xe; x++, o++) {
            const sX = (x + 0.5 - hw) / f, id = ib[o], d = 1 / zb[o], wx = cx + (bx + Rx * sX) * d, wy = cy + by * d, wz = cz + (bz + Rz * sX) * d;
            const mt = tMat[id], col = tCol[id], amb = tAmb[id];
            let r = col & 255, g = (col >> 8) & 255, b = (col >> 16) & 255, sun = tSun[id];
            if (mt === 2) {
                const n0 = d < 34 ? NOISE[((wx * 27 + wy * 11) & NOISE_MASK) | (((wz * 27 - wy * 19) & NOISE_MASK) << NOISE_SHIFT)] : 0;
                const n1 = NOISE[((wx * 9 + wy * 4 + n0 * 2) & NOISE_MASK) | (((wz * 9 - wy * 5 - n0 * 2) & NOISE_MASK) << NOISE_SHIFT)];
                const q = 1 + n0 * 0.24 + n1 * (d < 90 ? 0.36 : 0.26);
                r *= q * 1.04; g *= q; b *= q * 0.94;
            } else if (mt === 7 || mt === 9) {
                const n1 = NOISE[((wx * 17 + wy * 7) & NOISE_MASK) | (((wz * 17 + wy * 21) & NOISE_MASK) << NOISE_SHIFT)];
                const n2 = NOISE[((wx * 3.1 + wy * 2 + n1 * 1.8) & NOISE_MASK) | (((wz * 3.1 - wy * 3 - n1 * 1.8) & NOISE_MASK) << NOISE_SHIFT)];
                const q = 1 + n1 * 0.17 + n2 * 0.2;
                r *= q; g *= q; b *= q;
            } else if (mt === 0 || mt === 6 || mt === 10) {
                const q = 1 + 0.1 * NOISE[((wx * 8 + wz * 8) & NOISE_MASK) | (((wy * 34 + wx * 3) & NOISE_MASK) << NOISE_SHIFT)];
                r *= q; g *= q; b *= q;
            }
            if (mt === 6 || mt === 9) {
                // Lamps: a few point lights, no sun at all.
                const lamps = env.lamps, nl = lamps.length;
                let er = env.indoor[0], eg = env.indoor[1], eb = env.indoor[2];
                for (let j = 0; j < nl; j += 7) { const px = lamps[j] - wx, py = lamps[j + 1] - wy, pz = lamps[j + 2] - wz, q = 1 / (1 + (px * px + py * py + pz * pz) * lamps[j + 6]); er += lamps[j + 3] * q; eg += lamps[j + 4] * q; eb += lamps[j + 5] * q; }
                const q = 0.55 + 0.45 * amb; r *= er * q; g *= eg * q; b *= eb * q;
            } else if (mt === 4) {
                // Running water: streaks of light sliding downhill.
                const n1 = NOISE[((wx * 9 + wy * 13 + T * 16) & NOISE_MASK) | (((wz * 9) & NOISE_MASK) << NOISE_SHIFT)], n2 = NOISE[((wx * 4) & NOISE_MASK) | (((wz * 4 + wy * 6 + T * 9) & NOISE_MASK) << NOISE_SHIFT)];
                const fo = n1 + n2 > 0.7 ? 0.5 : 0, sk = 0.4 + n2 * 0.22;
                r = 40 * AR + SR * 10; g = 92 * AG + SG * 26; b = 98 * AB + SB * 28;
                r += (env.zenith[0] * 0.5 + env.horizon[0] * 0.5 - r) * sk; g += (env.zenith[1] * 0.5 + env.horizon[1] * 0.5 - g) * sk; b += (env.zenith[2] * 0.5 + env.horizon[2] * 0.5 - b) * sk;
                r += ((AR + SR * 0.7) * 200 - r) * fo; g += ((AG + SG * 0.7) * 205 - g) * fo; b += ((AB + SB * 0.7) * 208 - b) * fo;
            } else if (mt === 8) {
                const q = 0.45 + 0.2 * NOISE[((wx * 2 + wz * 2) & NOISE_MASK) | (((wy * 2) & NOISE_MASK) << NOISE_SHIFT)];
                r = env.horizon[0] * q; g = env.horizon[1] * q; b = env.horizon[2] * q; r += (255 - r) * night; g += (190 - g) * night; b += (96 - b) * night;
            } else if (mt !== 5) {
                if (sun > 0) { const c = CLOUD[((wx * 0.55 + clx) & CLOUD_MASK) | (((wz * 0.55 + clz) & CLOUD_MASK) << CLOUD_SHIFT)] - cover; if (c > 0) sun *= 1 - (c > 0.16 ? 0.55 : c * 3.44); }
                const lp = tLamp[id]; r *= AR * amb + SR * sun + lp * 1.15; g *= AG * amb + SG * sun + lp * 0.8; b *= AB * amb + SB * sun + lp * 0.4;
            }
            if (d > near) { const q = d * fogK, h = 1 - 1 / (1 + q * q * (1 + q)); r += (fogR[x] - r) * h; g += (fogG[x] - g) * h; b += (fogB[x] - b) * h; }
            out[o] = pack(r, g, b, dith + (x & 1) * 0.25);
        }
    }

    _sea(row, x, xe, bx, by, bz, seaD) {
        const { out, f, cx, cz, Rx, Rz, fogR, fogG, fogB, env, dith } = this, { alb, height: HG_, HN } = this.land;
        const hw = this.W / 2, T = env.t, wl = env.sea, dS = env.disc, X = env.discCol, XR = X[0], XG = X[1], XB = X[2], dxS = dS[0], dyS = dS[1], dzS = dS[2];
        const lit = env.amb[0] + env.sunCol[0] * 0.55, litG = env.amb[1] + env.sunCol[1] * 0.55, litB = env.amb[2] + env.sunCol[2] * 0.55;
        const ZR = env.zenith[0], ZG = env.zenith[1], ZB = env.zenith[2], nf = 0.16 / (1 + seaD * seaD * 0.00004), gl = env.glint;
        const q = seaD * env.fogK, fog = 1 - 1 / (1 + q * q * (1 + q));
        const step = seaD > 60 ? 2 : 1;       // far out, every other pixel is enough
        let prev = 0;
        for (let i = x; i < xe; i += step) {
            const sX = (i + 0.5 - hw) / f, dx = bx + Rx * sX, dz = bz + Rz * sX, wx = cx + dx * seaD, wz = cz + dz * seaD;
            let dep = 7, bed = 0;
            const u = wx + LAND_HALF, v = wz + LAND_HALF;
            if (u >= 0 && v >= 0 && u < HN - 1 && v < HN - 1) {
                const a = u | 0, c = v | 0, p = u - a, w = v - c, k = c * HN + a;
                dep = wl - ((HG_[k] * (1 - p) + HG_[k + 1] * p) * (1 - w) + (HG_[k + HN] * (1 - p) + HG_[k + HN + 1] * p) * w); if (dep < 0) dep = 0;
                if (dep < 2.4) bed = alb[((v * MAP_S) | 0) * MAP_N + ((u * MAP_S) | 0)];
            }
            const i1 = ((wx * 2.3 + T * 3.1) & NOISE_MASK) | (((wz * 2.3 + T * 1.7) & NOISE_MASK) << NOISE_SHIFT), i2 = ((wx * 0.62 - T * 1.3) & NOISE_MASK) | (((wz * 0.62 + T * 2.2) & NOISE_MASK) << NOISE_SHIFT);
            const nx = (WAVE_X[i1] * 0.55 + WAVE_X[i2]) * nf, nz = (WAVE_Z[i1] * 0.55 + WAVE_Z[i2]) * nf;
            const il = 1 / Math.sqrt(dx * dx + by * by + dz * dz), ex = dx * il, ey = by * il, ez = dz * il;
            let cs = -(ex * nx + ey + ez * nz); if (cs < 0.02) cs = 0.02;
            const inv = 1 - cs, fr = 0.03 + 0.78 * inv * inv * inv * inv * inv;
            // What the surface mirrors: the sky at the reflected angle.
            let ry = -ey + 1.1 * cs; if (ry > 1) ry = 1; const up = 1 - ry, hz = up * up * up;
            const FR = fogR[i], FG = fogG[i], FB = fogB[i], mr = ZR + (FR - ZR) * hz, mg = ZG + (FG - ZG) * hz, mb = ZB + (FB - ZB) * hz;
            // Body: turquoise over sand, blue where it is deep.
            const cl = 1 / (1 + dep * 0.55 + dep * dep * 0.09);
            let r = (12 + 34 * cl) * lit, g = (62 + 92 * cl) * litG, b = (92 + 66 * cl) * litB;
            if (dep < 2.4) { const s = 1 - dep / 2.4, see = s * s * 0.9, ca = 1 + WAVE_X[i1] * WAVE_Z[i2] * 0.4; r += ((bed & 255) * lit * ca - r) * see; g += (((bed >> 8) & 255) * litG * ca - g) * see; b += (((bed >> 16) & 255) * litB * ca - b) * see; }
            r += (mr - r) * fr; g += (mg - g) * fr; b += (mb - b) * fr;
            // Sun or moon on the ripples: a broad sheen broken into glitter.
            let sp = (ex + nx * 1.7) * dxS - ey * dyS + (ez + nz * 1.7) * dzS;
            if (sp > 0.9) {
                sp = (sp - 0.9) * 10; if (sp > 1) sp = 1;
                const tw = NOISE[((wx * 5 + T * 5) & NOISE_MASK) | (((wz * 5 - T * 4) & NOISE_MASK) << NOISE_SHIFT)];
                sp = sp * sp * sp * gl * (tw > 0.25 ? 0.75 : 0.22 + (tw > 0 ? tw : 0)); r += XR * sp; g += XG * sp; b += XB * sp;
            }
            // Foam: a lace that comes in with each wave and thins out behind it.
            if (dep < 1.5) {
                const lace = NOISE[((wx * 7 + nx * 20) & NOISE_MASK) | (((wz * 7 + nz * 20) & NOISE_MASK) << NOISE_SHIFT)], wob = NOISE[((wx * 0.35) & NOISE_MASK) | (((wz * 0.35) & NOISE_MASK) << NOISE_SHIFT)];
                const ph = dep * 2.3 + T * 0.24 + wob * 0.55, fp = ph - Math.floor(ph);
                let fo = (1 - dep / 1.5) * (fp < 0.16 ? fp * 6.2 : (1 - fp) * 0.78) + lace * 0.4 - 0.3 + (dep < 0.12 ? 0.35 : 0);
                if (fo > 0) { fo = fo > 0.45 ? 0.85 : fo * 1.9; r += (238 * lit - r) * fo; g += (242 * litG - g) * fo; b += (240 * litB - b) * fo; }
            }
            r += (FR - r) * fog; g += (FG - g) * fog; b += (FB - b) * fog;
            const p = pack(r, g, b, dith + (i & 1) * 0.25);
            out[row + i] = p;
            if (step === 2) { if (i > x) out[row + i - 1] = 0xff000000 | (((prev & 0xfefefe) >>> 1) + ((p & 0xfefefe) >>> 1) + (prev & p & 0x010101)); if (i + 1 < xe) out[row + i + 1] = p; prev = p; }
        }
    }

    _sky(row, x, xe, bx, by, bz) {
        const { out, f, cx, cz, Rx, Rz, fogR, fogG, fogB, env, dith } = this;
        const hw = this.W / 2, T = env.t, night = env.night, cover = env.cover, dS = env.disc, X = env.discCol, XR = X[0], XG = X[1], XB = X[2], dxS = dS[0], dyS = dS[1], dzS = dS[2];
        const ZR = env.zenith[0], ZG = env.zenith[1], ZB = env.zenith[2], CR = env.cloudCol[0], CG = env.cloudCol[1], CB = env.cloudCol[2], DR = env.cloudDark[0], DG = env.cloudDark[1], DB = env.cloudDark[2];
        const cX = cx * 0.05 + T * 1.1, cZ = cz * 0.05 + T * 0.55, ox = (env.sun[0] * 9) | 0, oz = (env.sun[2] * 9) | 0, halo = env.halo, dr = env.discR, de = env.discE;
        let prev = 0;
        for (let i = x; i < xe; i += 2) {
            const sX = (i + 0.5 - hw) / f, dx = bx + Rx * sX, dz = bz + Rz * sX, il = 1 / Math.sqrt(dx * dx + by * by + dz * dz);
            let e = by * il; if (e < 0) e = 0;
            const up = 1 - e, hz = up * up * up * (0.4 + 0.6 * up * up);
            let r = ZR + (fogR[i] - ZR) * hz, g = ZG + (fogG[i] - ZG) * hz, b = ZB + (fogB[i] - ZB) * hz;
            const c = (dx * dxS + by * dyS + dz * dzS) * il;
            if (night > 0.3 && e > 0.02) {
                // Stars live on a grid of directions, so they hold still as you turn.
                const q = 430 / (Math.abs(dx) + by + Math.abs(dz)), s = STARS[((dx * q + 1024) & 511) | (((dz * q + 1024) & 511) << 9)];
                if (s > 0) { const tw = s * (night - 0.3) * 1.43 * (0.75 + 0.25 * Math.sin(T * 2 + s * 90 + dx * 40)) * (e < 0.2 ? e * 5 : 1); r += tw; g += tw; b += tw * 1.05; }
            }
            if (c > 0.6) {
                const h1 = (c - 0.6) * 2.5, h2 = h1 * h1 * h1 * h1 * halo;
                r += (XR - r) * h2; g += (XG - g) * h2; b += (XB - b) * h2;
                if (c > dr) { const k = Math.min(1, (c - dr) * de); r += (XR * 1.2 - r) * k; g += (XG * 1.2 - g) * k; b += (XB * 1.2 - b) * k; }
            }
            if (e > 0.015) {
                const q = 46 / (e + 0.06) * il * 1.6, u = dx * q + cX, v = dz * q + cZ, u0 = Math.floor(u), v0 = Math.floor(v), fu = u - u0, fv = v - v0;
                const a0 = u0 & CLOUD_MASK, a1 = (u0 + 1) & CLOUD_MASK, b0 = (v0 & CLOUD_MASK) << CLOUD_SHIFT, b1 = ((v0 + 1) & CLOUD_MASK) << CLOUD_SHIFT, p = CLOUD[a0 | b0], p1 = CLOUD[a1 | b0], p2 = CLOUD[a0 | b1], p3 = CLOUD[a1 | b1];
                const n1 = p + (p1 - p) * fu + (p2 - p + (p - p1 - p2 + p3) * fu) * fv - cover;
                if (n1 > 0) {
                    let al = n1 * 7.5; if (al > 1) al = 1; al = al * al * (3 - 2 * al) * 0.93;
                    if (e < 0.16) al *= (e - 0.015) * 6.9;
                    // Thicker toward the sun means this side is in shade.
                    const n2 = CLOUD[((u0 + ox) & CLOUD_MASK) | (((v0 + oz) & CLOUD_MASK) << CLOUD_SHIFT)] - cover;
                    let s = n1 * 1.1 + (n2 > 0 ? n2 * 1.3 : 0) - 0.05; if (s < 0) s = 0; if (s > 1) s = 1;
                    const rim = c > 0.5 ? (c - 0.5) * 0.36 * (1 - s) : 0;
                    r += (CR + (DR - CR) * s + XR * rim - r) * al; g += (CG + (DG - CG) * s + XG * rim - g) * al; b += (CB + (DB - CB) * s + XB * rim - b) * al;
                }
            }
            const p = pack(r, g, b, dith + (i & 2) * 0.12);
            out[row + i] = p;
            if (i > x) out[row + i - 1] = 0xff000000 | (((prev & 0xfefefe) >>> 1) + ((p & 0xfefefe) >>> 1) + (prev & p & 0x010101));
            if (i + 1 < xe) out[row + i + 1] = p;
            prev = p;
        }
    }

    /** Blend pixels that sit on a depth edge with their neighbours: cheap antialiasing for silhouettes. */
    _soften(out) {
        const { W, zb } = this, rows = this.y1 - this.y0;
        for (let y = 1; y < rows - 1; y++) {
            for (let o = y * W + 1, e = o + W - 2; o < e; o++) {
                const w = zb[o], t = w * 0.07 + 1e-4;
                const h = zb[o - 1] - zb[o + 1], v = zb[o - W] - zb[o + W];
                if (h > t || h < -t || v > t || v < -t) {
                    const a = ((out[o - 1] & 0xfefefe) >>> 1) + ((out[o + 1] & 0xfefefe) >>> 1);
                    const b = ((out[o - W] & 0xfefefe) >>> 1) + ((out[o + W] & 0xfefefe) >>> 1);
                    const c = ((a & 0xfefefe) >>> 1) + ((b & 0xfefefe) >>> 1);
                    out[o] = 0xff000000 | (((out[o] & 0xfefefe) >>> 1) + ((c & 0xfefefe) >>> 1));
                }
            }
        }
    }
}
