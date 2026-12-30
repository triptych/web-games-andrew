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

import { NOISE, NOISE_MASK, NOISE_SHIFT, CLOUD, CLOUD_MASK, CLOUD_SHIFT, WAVE_X, WAVE_Z, STARS, STAR_N, DETAIL0, DETAIL1, DETAIL2 } from './textures.js';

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
    CARD: 11,    // loose leaves: as LEAF, seen from both sides
    POOL: 12,    // still water under ground, with rings where the roof drips
};
const TWO_SIDED = new Uint8Array(16);
TWO_SIDED[MAT.BLADE] = TWO_SIDED[MAT.STREAM] = TWO_SIDED[MAT.CARD] = 1;

const NEAR = 0.12;
export const LAND_HALF = 320;          // the land maps cover -320..320 on both axes
export const MAP_N = 1024;             // texels per side
const MAP_S = MAP_N / (LAND_HALF * 2);

/** Turn a { verts, tris } mesh into flat typed arrays with per-face normals and bounds. */
export function compileMesh(m) {
    const nv = m.verts.length, nt = m.tris.length;
    const pos = new Float32Array(nv * 3), sway = new Float32Array(nv);
    const vn = m.verts.some((v) => v[4] !== undefined) ? new Float32Array(nv * 3) : null;      // directions out of a crown's middle
    let cx = 0, cy = 0, cz = 0, hasSway = false;
    for (let i = 0; i < nv; i++) {
        const v = m.verts[i];
        pos[i * 3] = v[0]; pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[2];
        if (v[3]) { sway[i] = v[3]; hasSway = true; }
        if (vn && v[4] !== undefined) { vn[i * 3] = v[4]; vn[i * 3 + 1] = v[5]; vn[i * 3 + 2] = v[6]; }
        cx += v[0]; cy += v[1]; cz += v[2];
    }
    cx /= nv || 1; cy /= nv || 1; cz /= nv || 1;
    let r = 0;
    for (let i = 0; i < nv; i++) r = Math.max(r, Math.hypot(pos[i * 3] - cx, pos[i * 3 + 1] - cy, pos[i * 3 + 2] - cz));
    const idx = new Uint32Array(nt * 3), nrm = new Float32Array(nt * 3), col = new Uint32Array(nt), mat = new Uint8Array(nt);
    for (let t = 0; t < nt; t++) {
        const [a, b, c, k, mt, soft] = m.tris[t];
        idx[t * 3] = a; idx[t * 3 + 1] = b; idx[t * 3 + 2] = c;
        const A = m.verts[a], B = m.verts[b], C = m.verts[c];
        const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
        nrm[t * 3] = nx / l; nrm[t * 3 + 1] = ny / l; nrm[t * 3 + 2] = nz / l;
        // Foliage is lit partly as the round mass it stands for, not as the flat cut it is made of.
        if (soft) { const x = nx / l * 0.2 + soft[0] * 0.8, y = ny / l * 0.2 + soft[1] * 0.8, z = nz / l * 0.2 + soft[2] * 0.8, q = Math.hypot(x, y, z) || 1; nrm[t * 3] = x / q; nrm[t * 3 + 1] = y / q; nrm[t * 3 + 2] = z / q; }
        const q = (v) => (v < 0 ? 0 : v > 255 ? 255 : v) | 0;
        col[t] = q(k[0]) | (q(k[1]) << 8) | (q(k[2]) << 16);
        mat[t] = mt ?? m.mat ?? 0;
    }
    return { vn, pos, sway: hasSway ? sway : null, idx, nrm, col, mat, cx, cy, cz, r, nv, nt };
}

/** Four packed colours, weighted by position between them. */
function mix4(p0, p1, p2, p3, a, c) {
    const w3 = (a * c * 256) | 0, w2 = ((1 - a) * c * 256) | 0, w1 = (a * (1 - c) * 256) | 0, w0 = 256 - w1 - w2 - w3;
    return (((p0 & 255) * w0 + (p1 & 255) * w1 + (p2 & 255) * w2 + (p3 & 255) * w3) >> 8) | ((((p0 >> 8) & 255) * w0 + ((p1 >> 8) & 255) * w1 + ((p2 >> 8) & 255) * w2 + ((p3 >> 8) & 255) * w3) & 0xff00) | (((((p0 >> 16) & 255) * w0 + ((p1 >> 16) & 255) * w1 + ((p2 >> 16) & 255) * w2 + ((p3 >> 16) & 255) * w3) & 0xff00) << 8);
}

/** Halfway between two packed colours. */
function mid(a, b) { return 0xff000000 | (((a & 0xfefefe) >>> 1) + ((b & 0xfefefe) >>> 1) + (a & b & 0x010101)); }

/** Roll off the highlights, dither, and pack to ABGR. */
function pack(r, g, b, di) {
    r += di; g += di; b += di;
    if (r > 180) { const t = r - 180; r = 180 + t / (1 + t * 0.0052); } if (g > 180) { const t = g - 180; g = 180 + t / (1 + t * 0.0052); } if (b > 180) { const t = b - 180; b = 180 + t / (1 + t * 0.0052); }
    return 0xff000000 | ((b > 255 ? 255 : b < 0 ? 0 : b) << 16) | ((g > 255 ? 255 : g < 0 ? 0 : g) << 8) | (r > 255 ? 255 : r < 0 ? 0 : r);
}

/** Read a 256×256 tiling table between its entries. For water near enough to see them. */
function blend(A, u, v) {
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, x0 = i & 255, x1 = (i + 1) & 255, y0 = (j & 255) << 8, y1 = ((j + 1) & 255) << 8;
    const p = A[y0 | x0], q = A[y1 | x0], t = p + (A[y0 | x1] - p) * a;
    return t + (q + (A[y1 | x1] - q) * a - t) * b;
}

/**
 * How much sun gets past the clouds here, 0.45 to 1. A cell of the cloud map covers almost two metres
 * of ground, so it is blended between its neighbours: unblended, its edges cross the sand like rulers.
 */
function cloudShade(u, v, cover) {
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, x0 = i & CLOUD_MASK, x1 = (i + 1) & CLOUD_MASK, y0 = (j & CLOUD_MASK) << CLOUD_SHIFT, y1 = ((j + 1) & CLOUD_MASK) << CLOUD_SHIFT;
    const p = CLOUD[y0 | x0], q = CLOUD[y1 | x0], t = p + (CLOUD[y0 | x1] - p) * a, c = t + (q + (CLOUD[y1 | x1] - q) * a - t) * b - cover;
    return c <= 0 ? 1 : c > 0.16 ? 0.45 : 1 - c * 3.44;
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
        this.tSun = g(Float32Array, this.tSun); this.tLamp = g(Float32Array, this.tLamp); this.tGX = g(Float32Array, this.tGX); this.tGY = g(Float32Array, this.tGY); this.tAmb = g(Float32Array, this.tAmb);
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
        const { idx, nrm, col, mat, vn } = m, rows = this.y1 - this.y0, wide = this.W;
        for (let t = 0, j = 0; t < m.nt; t++, j += 3) {
            const a = idx[j], b = idx[j + 1], d = idx[j + 2];
            const za = VZ[a], zb = VZ[b], zd = VZ[d];
            const ia = za >= NEAR, ib = zb >= NEAR, id = zd >= NEAR;
            if (!ia && !ib && !id) continue;
            if (this.nt >= this.cap) this._alloc(this.cap * 2);
            const mt = mat[t], k = this.nt;
            // Push through a bough and it parts: leaves right against the eye are not drawn.
            if ((mt === MAT.LEAF || mt === MAT.CARD) && za < 1.7 && zb < 1.7 && zd < 1.7 && (za < 0.8 || zb < 0.8 || zd < 0.8)) continue;
            let front;
            if (ia && ib && id) {
                // Most triangles face away or miss this band. Turn them back here, before the call.
                const x0 = SX[a], y0 = SY[a], x1 = SX[b], y1 = SY[b], x2 = SX[d], y2 = SY[d];
                if (y0 < 0 && y1 < 0 && y2 < 0 || y0 > rows && y1 > rows && y2 > rows || x0 < 0 && x1 < 0 && x2 < 0 || x0 > wide && x1 > wide && x2 > wide) continue;
                if ((x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0) >= 0 && TWO_SIDED[mt] === 0) continue;
                front = this._fill(SX[a], SY[a], SW[a], SX[b], SY[b], SW[b], SX[d], SY[d], SW[d], k, TWO_SIDED[mt]);
            } else front = this._clipFill(a, b, d, k, TWO_SIDED[mt]);
            if (front === 0) continue;
            const ny = nrm[j + 1] * front;
            const l = (nrm[j] * lx + nrm[j + 2] * lz) * front + ny * ly;
            this.tMat[k] = mt;
            this.tCol[k] = tint !== 0 && mt === MAT.BLADE && col[t] === 0 ? tint : col[t];
            if (mt === MAT.LEAF || mt === MAT.CARD) this.tSun[k] = (l * 0.5 + 0.46) * sun;           // light wraps through leaves
            else if (mt === MAT.BLADE) this.tSun[k] = 0.85 * sun;
            else this.tSun[k] = l > 0 ? l * sun : 0;
            this.tAmb[k] = 0.8 + 0.2 * ny;
            this.tLamp[k] = this.lamp;
            this.tGX[k] = this.tGY[k] = 0;
            if (mt === MAT.LEAF && vn !== null && ia && ib && id) {
                // Light runs smoothly across a crown: work it out at the corners and store how it changes over the screen.
                const f1 = (q) => ((vn[q] * lx + vn[q + 1] * ly + vn[q + 2] * lz) * 0.5 + 0.46) * sun, x0 = SX[a], y0 = SY[a], ux = SX[b] - x0, uy = SY[b] - y0, wx1 = SX[d] - x0, wy1 = SY[d] - y0, ar = ux * wy1 - uy * wx1;
                if (ar > 0.5 || ar < -0.5) { const s0 = f1(a * 3), p = f1(b * 3) - s0, q = f1(d * 3) - s0, gx = (p * wy1 - q * uy) / ar, gy = (q * ux - p * wx1) / ar; this.tGX[k] = gx; this.tGY[k] = gy; this.tSun[k] = s0 - gx * x0 - gy * y0; this.tAmb[k] = 0.92; }
            }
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
     * and each kind has its own small loop. One loop that handled all four was a good third slower:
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
        this._fillIn(out);
        if (env.night > 0.45 && !env.under) this._stars(out);
        this._soften(out);
        if (env.beam) this._beam(out);
    }

    /**
     * The lighthouse beam: light scattered toward the eye from two cones of haze. For each pixel, find
     * where its ray passes closest to the beam's axis, no farther than whatever the pixel shows, so
     * trees and hills stand in front of the light or are brushed by it.
     */
    _beam(out) {
        const { W, H, y0, y1, f, zb, env, cx, cy, cz, Rx, Rz } = this, B = env.beam, px = cx - B[0], py = cy - B[1], pz = cz - B[2], hw = W / 2, K = B[6];
        for (let y = y0, row = 0; y < y1; y++, row += W) {
            const sY = (H / 2 - (y + 0.5)) / f, bx = this.Fx + this.Ux * sY, dy = this.Fy + this.Uy * sY, bz = this.Fz + this.Uz * sY, sea = dy < -1e-5 ? (env.sea - cy) / dy : 1e9;
            for (let x = 0; x < W; x += 2) {
                const o = row + x, sX = (x + 1 - hw) / f, dx = bx + Rx * sX, dz = bz + Rz * sX, a = dx * dx + dy * dy + dz * dz, dd = dx * px + dy * py + dz * pz;
                let D = zb[o] > 0 ? 1 / zb[o] : 1e9; if (sea < D) D = sea;
                let I = 0;
                for (let n = 1; n >= -1; n -= 2) {
                    const ax = B[3] * n, ay = B[4], az = B[5] * n, bb = dx * ax + dy * ay + dz * az, e = ax * px + ay * py + az * pz, den = a - bb * bb;
                    let t = den > 1e-6 ? (bb * e - dd) / den : 0; if (t < 0) t = 0; if (t > D) t = D;
                    let s = e + t * bb; if (s < 0) s = 0; if (s > 190) s = 190;
                    const qx = px + dx * t - ax * s, qy = py + dy * t - ay * s, qz = pz + dz * t - az * s, w = 0.45 + s * 0.05, g = 1 / (1 + (qx * qx + qy * qy + qz * qz) / (w * w));
                    if (g > 0.05) I += (g - 0.05) * (g - 0.05) * (n > 0 ? 1 : 0.55) * (1 - s / 190) ** 3 * 1.15;
                }
                // The lamp itself, if nothing nearer hides it.
                const tp = -dd / a; let L = 0; if (tp > 0 && tp < D + 1.5) { const qx = px + dx * tp, qy = py + dy * tp, qz = pz + dz * tp, q = (qx * qx + qy * qy + qz * qz) / (1 + tp * tp * 0.00012); L = B[7] / (1 + q * 2.2); }
                I = I * K + L; if (I < 0.006) continue;
                for (let i = o; i < o + 2 && i < row + W; i++) { const p = out[i]; let r = (p & 255) + I * 255, g = ((p >> 8) & 255) + I * 232, b = ((p >> 16) & 255) + I * 176; out[i] = 0xff000000 | ((b > 255 ? 255 : b) << 16) | ((g > 255 ? 255 : g) << 8) | (r > 255 ? 255 : r); }
            }
        }
    }

    _ground(row, x, xe, bx, by, bz) {
        const { out, zb, ib, tMat, f, cx, cz, Rx, Rz, fogR, fogG, fogB, env, dith } = this, { alb, light, glow, kind } = this.land;
        const W = this.W, y = row / W, inner = y > 0 && y < this.y1 - this.y0 - 1;
        const hw = this.W / 2, AR = env.amb[0], AG = env.amb[1], AB = env.amb[2], SR = env.sunCol[0], SG = env.sunCol[1], SB = env.sunCol[2];
        const night = env.night * 0.0062, cover = env.cover, fogK = env.fogK, clx = env.t * 0.605 + env.sun[0] * 60 + env.skyX, clz = env.t * 0.3025 + env.sun[2] * 60 + env.skyZ, near = env.inside || env.under ? 20 : 0;
        let shade = 1, last = -9;
        const fine = 560 / this.H, calm = this.H < 420 ? 0.55 + (this.H - 200) * 0.002 : 1;      // a small picture cannot hold fine detail: use less of it

        for (let o = row + x; x < xe; x++, o++) {
            // On an unbroken surface only one pixel in four is worked out (even column, even row); _fillIn()
            // blends the rest from those. Anything beside an edge is always worked out for itself.
            if (inner && x > 0 && x < W - 1 && ((x | y) & 1) === 1) {
                const w = zb[o], t = w * 0.014; let e;
                if ((y & 1) === 0) e = tMat[ib[o - 1]] === 1 && tMat[ib[o + 1]] === 1 ? zb[o - 1] + zb[o + 1] - w - w : 9;
                else if ((x & 1) === 0) e = tMat[ib[o - W]] === 1 && tMat[ib[o + W]] === 1 ? zb[o - W] + zb[o + W] - w - w : 9;
                else if (tMat[ib[o - W - 1]] === 1 && tMat[ib[o + W + 1]] === 1 && tMat[ib[o - W + 1]] === 1 && tMat[ib[o + W - 1]] === 1) { e = zb[o - W - 1] + zb[o + W + 1] - w - w; const e2 = zb[o - W + 1] + zb[o + W - 1] - w - w; if (e2 > t || e2 < -t) e = 9; } else e = 9;
                if (e < t && e > -t) { out[o] = 0; continue; }
            }
            const sX = (x + 0.5 - hw) / f, d = 1 / zb[o], wx = cx + (bx + Rx * sX) * d, wz = cz + (bz + Rz * sX) * d;
            let pr, pg, pb, sun, q0 = 0;
            if (d < 15) {
                // At your feet: blend the land maps between texels, then lay close-up detail over them.
                let u = (wx + LAND_HALF) * MAP_S - 0.5, v = (wz + LAND_HALF) * MAP_S - 0.5; if (u < 0) u = 0; if (v < 0) v = 0; if (u > MAP_N - 2) u = MAP_N - 2; if (v > MAP_N - 2) v = MAP_N - 2;
                const i = u | 0, j = v | 0, a = u - i, c = v - j, k = j * MAP_N + i, k1 = k + 1, k2 = k + MAP_N, k3 = k2 + 1;
                const w3 = (a * c * 256) | 0, w2 = ((1 - a) * c * 256) | 0, w1 = (a * (1 - c) * 256) | 0, w0 = 256 - w1 - w2 - w3, p0 = alb[k], p1 = alb[k1], p2 = alb[k2], p3 = alb[k3];
                const rb = (p0 & 0xff00ff) * w0 + (p1 & 0xff00ff) * w1 + (p2 & 0xff00ff) * w2 + (p3 & 0xff00ff) * w3;
                pr = ((rb & 0xffff) >> 8); pb = (rb / 16777216) & 255; pg = (((p0 >> 8) & 255) * w0 + ((p1 >> 8) & 255) * w1 + ((p2 >> 8) & 255) * w2 + ((p3 >> 8) & 255) * w3) >> 8;
                sun = (light[k] * w0 + light[k1] * w1 + light[k2] * w2 + light[k3] * w3) * 0.0000168;
                if (night > 0) q0 = (glow[k] * w0 + glow[k1] * w1 + glow[k2] * w2 + glow[k3] * w3) * 0.0039 * night;
                const n = NOISE[((wx * 31) & NOISE_MASK) | (((wz * 31) & NOISE_MASK) << NOISE_SHIFT)], t = kind[(((v + 0.5 + n * 0.8) | 0) * MAP_N + ((u + 0.5 - n * 0.8) | 0))] << 16;
                const fd = d * fine, g = fd < 4.5 ? DETAIL0[t | ((wx * 100) & 255) | (((wz * 100) & 255) << 8)] : fd < 9 ? DETAIL1[t | ((wx * 50) & 255) | (((wz * 50) & 255) << 8)] : DETAIL2[t | ((wx * 25) & 255) | (((wz * 25) & 255) << 8)];
                const m = NOISE[((wx * 3.1 + n) & NOISE_MASK) | (((wz * 3.1 + n) & NOISE_MASK) << NOISE_SHIFT)], h = 1 + g * calm * (d < 9 ? 1 : (15 - d) * 0.167) + m * 0.09;
                pr *= h; pg *= h; pb *= h;
            } else {
                // Farther off, pushing the lookup about with noise turns the map's squares into ragged
                // natural edges; the coarser noise is jittered by the finer one.
                let n0 = 0, nb = 0;
                if (d < 48) { const i = (wx * 24) & NOISE_MASK, j = (wz * 24) & NOISE_MASK; n0 = NOISE[i | (j << NOISE_SHIFT)]; nb = NOISE[j | ((i ^ 85) << NOISE_SHIFT)]; }
                const n1 = NOISE[((wx * 4.3 + n0 * 2.5) & NOISE_MASK) | (((wz * 4.3 + nb * 2.5) & NOISE_MASK) << NOISE_SHIFT)];
                const u = (wx + n0 * 0.62 + n1 * 0.3 + LAND_HALF) * MAP_S, v = (wz + nb * 0.62 - n1 * 0.3 + LAND_HALF) * MAP_S;
                const k = u >= 0 && v >= 0 && u < MAP_N && v < MAP_N ? (v | 0) * MAP_N + (u | 0) : 0, p = alb[k];
                const gr = 1 + (d < 60 ? (n0 * 0.16 + n1 * 0.1) * calm * (1 - d / 60) : 0) + n1 * 0.07;
                pr = (p & 255) * gr; pg = ((p >> 8) & 255) * gr; pb = ((p >> 16) & 255) * gr; sun = light[k] * 0.0043; if (night > 0) q0 = glow[k] * night;
            }
            // Cloud shadows are broad: one lookup serves four pixels.
            if (x - last > 3) { last = x; shade = cloudShade(wx * 0.55 + clx, wz * 0.55 + clz, cover); }
            sun *= shade;
            let r = pr * (AR + SR * sun + q0 * 1.15), g = pg * (AG + SG * sun + q0 * 0.8), b = pb * (AB + SB * sun + q0 * 0.4);
            if (d > near) { const q = d * fogK, h = 1 - 1 / (1 + q * q * (1 + q)); r += (fogR[x] - r) * h; g += (fogG[x] - g) * h; b += (fogB[x] - b) * h; }
            out[o] = pack(r, g, b, dith + (x & 1) * 0.25);
        }
    }

    _things(row, x, xe, bx, by, bz) {
        const { out, zb, ib, tCol, tMat, tSun, tAmb, tLamp, tGX, tGY, f, cx, cy, cz, Rx, Rz, fogR, fogG, fogB, env, dith } = this;
        const W = this.W, y = row / W, inner = y > 0 && y < this.y1 - this.y0 - 1;
        const hw = this.W / 2, AR = env.amb[0], AG = env.amb[1], AB = env.amb[2], SR = env.sunCol[0], SG = env.sunCol[1], SB = env.sunCol[2];
        const night = env.night, cover = env.cover, fogK = env.fogK, T = env.t, near = env.inside || env.under ? 20 : 0;
        const clx = T * 0.605 + env.sun[0] * 60 + env.skyX, clz = T * 0.3025 + env.sun[2] * 60 + env.skyZ;
        let lid = -1, lx4 = 0, er = 0, eg = 0, eb = 0;
        for (let o = row + x; x < xe; x++, o++) {
            // On an unbroken surface only one pixel in four is worked out (even column, even row); _fillIn()
            // blends the rest from those. Anything beside an edge is always worked out for itself.
            if (inner && x > 0 && x < W - 1 && ((x | y) & 1) === 1) {
                const id0 = ib[o]; const w = zb[o], t = w * 0.014; let e;
                if ((y & 1) === 0) e = ib[o - 1] === id0 && ib[o + 1] === id0 ? zb[o - 1] + zb[o + 1] - w - w : 9;
                else if ((x & 1) === 0) e = ib[o - W] === id0 && ib[o + W] === id0 ? zb[o - W] + zb[o + W] - w - w : 9;
                else if (ib[o - W - 1] === id0 && ib[o + W + 1] === id0 && ib[o - W + 1] === id0 && ib[o + W - 1] === id0) { e = zb[o - W - 1] + zb[o + W + 1] - w - w; const e2 = zb[o - W + 1] + zb[o + W - 1] - w - w; if (e2 > t || e2 < -t) e = 9; } else e = 9;
                if (e < t && e > -t) { out[o] = 0; continue; }
            }
            const sX = (x + 0.5 - hw) / f, id = ib[o], d = 1 / zb[o], wx = cx + (bx + Rx * sX) * d, wy = cy + by * d, wz = cz + (bz + Rz * sX) * d;
            const mt = tMat[id], col = tCol[id], amb = tAmb[id];
            let r = col & 255, g = (col >> 8) & 255, b = (col >> 16) & 255, sun = tSun[id];
            if (mt === 2) { sun += tGX[id] * (x + 0.5) + tGY[id] * (y + 0.5); if (sun < 0) sun = 0; else if (sun > 1.05) sun = 1.05; }
            if (mt === 2 || mt === 11) {
                const n0 = d < 34 ? NOISE[((wx * 27 + wy * 11) & NOISE_MASK) | (((wz * 27 - wy * 19) & NOISE_MASK) << NOISE_SHIFT)] : 0;
                const n1 = NOISE[((wx * 9 + wy * 4 + n0 * 2) & NOISE_MASK) | (((wz * 9 - wy * 5 - n0 * 2) & NOISE_MASK) << NOISE_SHIFT)];
                // Up close, the turf tile's strokes pass for leaves and needles.
                const lf = d < 3.2 ? blend(DETAIL0, (wx + wz) * 62, wy * 70 + (wx - wz) * 24) * 0.95 : d < 7 ? DETAIL0[(((wx + wz) * 62) & 255) | (((wy * 70 + (wx - wz) * 24) & 255) << 8)] * 0.95 : d < 18 ? DETAIL1[(((wx + wz) * 31) & 255) | (((wy * 35 + (wx - wz) * 12) & 255) << 8)] * 0.95 : 0;
                const q = 1 + lf + n0 * 0.16 + n1 * (d < 90 ? 0.3 : 0.26);
                r *= q * 1.04; g *= q; b *= q * 0.94;
            } else if (mt === 7 || mt === 9) {
                const n1 = NOISE[((wx * 17 + wy * 7) & NOISE_MASK) | (((wz * 17 + wy * 21) & NOISE_MASK) << NOISE_SHIFT)];
                const n2 = NOISE[((wx * 3.1 + wy * 2 + n1 * 1.8) & NOISE_MASK) | (((wz * 3.1 - wy * 3 - n1 * 1.8) & NOISE_MASK) << NOISE_SHIFT)];
                const st = d < 8 ? DETAIL1[196608 | (((wx + wy * 0.6) * 60) & 255) | (((wz * 60 + wy * 44) & 255) << 8)] * (0.8 - d * 0.1) : 0;
                const q = 1 + st + n1 * 0.15 + n2 * 0.18;
                r *= q; g *= q; b *= q;
            } else if (mt === 0 || mt === 6 || mt === 10) {
                const q = 1 + 0.1 * NOISE[((wx * 8 + wz * 8) & NOISE_MASK) | (((wy * 34 + wx * 3) & NOISE_MASK) << NOISE_SHIFT)];
                r *= q; g *= q; b *= q;
            }
            if (mt === 6 || mt === 9) {
                // Lamps: a few point lights, no sun at all.
                // Their light changes slowly across a face, so it is worked out every fourth pixel.
                if (id !== lid || x - lx4 > 3) { lid = id; lx4 = x; const lamps = env.lamps, nl = lamps.length; er = env.indoor[0]; eg = env.indoor[1]; eb = env.indoor[2];
                for (let j = 0; j < nl; j += 7) { const px = lamps[j] - wx, py = lamps[j + 1] - wy, pz = lamps[j + 2] - wz, q = 1 / (1 + (px * px + py * py + pz * pz) * lamps[j + 6]); er += lamps[j + 3] * q; eg += lamps[j + 4] * q; eb += lamps[j + 5] * q; } }
                const q = 0.55 + 0.45 * amb; r *= er * q; g *= eg * q; b *= eb * q;
            } else if (mt === 4) {
                // Running water. The land remembers how far downstream and how far from the middle each spot is,
                // so the current runs unbroken round bends and the banks are smooth however coarse the mesh.
                const u = wx + LAND_HALF, v = wz + LAND_HALF, i = u | 0, j = v | 0, L = this.land, half = r * 0.01 + 0.05, still = b > 1; let steep = 0, grain = 1, sunny = 0.5, off = 0, bed = 0, al = wx, ac = wz;
                if (!still && u > 0 && v > 0 && i < L.HN - 1 && j < L.HN - 1) {
                    const p = u - i, q = v - j, k = j * L.HN + i, w0 = (1 - p) * (1 - q), w1 = p * (1 - q), w2 = (1 - p) * q, w3 = p * q, R = L.run, D = L.side, F = L.fall; steep = F[k] * w0 + F[k + 1] * w1 + F[k + L.HN] * w2 + F[k + L.HN + 1] * w3; ac = D[k] * w0 + D[k + 1] * w1 + D[k + L.HN] * w2 + D[k + L.HN + 1] * w3;
                    const lo = Math.min(R[k], R[k + 1], R[k + L.HN], R[k + L.HN + 1]), hi = Math.max(R[k], R[k + 1], R[k + L.HN], R[k + L.HN + 1]); al = hi - lo < 4 ? R[k] * w0 + R[k + 1] * w1 + R[k + L.HN] * w2 + R[k + L.HN + 1] * w3 : R[k];
                    const bk = ((v * MAP_S) | 0) * MAP_N + ((u * MAP_S) | 0); off = (ac < 0 ? -ac : ac) / half; const mu = u * MAP_S - 0.5, mv = v * MAP_S - 0.5, mi = mu | 0, mj = mv | 0, mk = mj * MAP_N + mi; bed = mix4(L.alb[mk], L.alb[mk + 1], L.alb[mk + MAP_N], L.alb[mk + MAP_N + 1], mu - mi, mv - mj); if (d < 15) { const tl = L.kind[bk] << 16; grain = 1 + (d < 5 ? DETAIL0[tl | ((wx * 100) & 255) | (((wz * 100) & 255) << 8)] : DETAIL1[tl | ((wx * 50) & 255) | (((wz * 50) & 255) << 8)]) * (d < 9 ? 1 : (15 - d) * 0.167); } { const G = L.light, a = mu - mi, c = mv - mj; sunny = ((G[mk] * (1 - a) + G[mk + 1] * a) * (1 - c) + (G[mk + MAP_N] * (1 - a) + G[mk + MAP_N + 1] * a) * c) * 0.0043 * cloudShade(wx * 0.55 + clx, wz * 0.55 + clz, cover); }
                }
                const n1 = blend(NOISE, al * 2.2 - T * 9, ac * 11), n2 = blend(NOISE, al * 5 - T * 15, ac * 17 + 40), lr = AR + SR * 0.5, lg = AG + SG * 0.5, lb = AB + SB * 0.5;
                let fo = steep > 0.05 ? (n1 + n2 * 0.7 - 0.7 + steep * 1.1) * steep * 0.9 : 0; fo = fo < 0 ? 0 : fo > 0.72 ? 0.72 : fo; const line = n1 + n2 * 0.6 > 0.62 ? (n1 + n2 * 0.6 - 0.62) * 0.4 : 0; fo += line > 0.17 ? 0.17 : line;
                const e = off < 0.45 ? 0 : off > 1.05 ? 1 : (off - 0.45) / 0.6, see = still ? 0 : 0.16 + e * e * (3 - 2 * e) * 0.8, sk = (0.24 + n2 * 0.07 + n1 * 0.08) * (1 - e * 0.6);
                r = 30 * lr; g = 76 * lg; b = 80 * lb;
                r += (env.zenith[0] * 0.55 + env.horizon[0] * 0.45 - r) * sk; g += (env.zenith[1] * 0.55 + env.horizon[1] * 0.45 - g) * sk; b += (env.zenith[2] * 0.55 + env.horizon[2] * 0.45 - b) * sk;
                const wetK = (0.62 + 0.38 * e) * (1 + (grain - 1) * e), su = 0.5 + (sunny - 0.5) * e;
                r += ((bed & 255) * (AR + SR * su) * wetK - r) * see; g += (((bed >> 8) & 255) * (AG + SG * su) * wetK - g) * see; b += (((bed >> 16) & 255) * (AB + SB * su) * wetK - b) * see;
                fo *= 1 - e;
                r += (lr * 190 - r) * fo; g += (lg * 196 - g) * fo; b += (lb * 200 - b) * fo;
            } else if (mt === 8) {
                const q = 0.45 + 0.2 * NOISE[((wx * 2 + wz * 2) & NOISE_MASK) | (((wy * 2) & NOISE_MASK) << NOISE_SHIFT)];
                r = env.horizon[0] * q; g = env.horizon[1] * q; b = env.horizon[2] * q; r += (255 - r) * night; g += (190 - g) * night; b += (96 - b) * night;
            } else if (mt === 12) {
                // Rings spread from each drip; the crystals' glow breaks up on them.
                const P = env.pool; let h = 0;
                for (let i = 0; i < 3; i++) { const e = P[i * 4 + 3], px = wx - P[i * 4], pz = wz - P[i * 4 + 1], l = Math.sqrt(px * px + pz * pz), k = l - e * 1.15; if (k < 0.12 && k > -0.75) h += Math.sin(k * 21) * (1 + k * 1.33) / (1 + e * 1.1); }
                const i1 = ((wx * 5 + T * 1.5) & NOISE_MASK) | (((wz * 5 + T) & NOISE_MASK) << NOISE_SHIFT), w = WAVE_X[i1] * 0.14 + h * 0.55, gz = by / Math.sqrt(1 + by * by), k = 0.62 + w * 0.5 + (1 + gz) * 0.35, hi = w > 0.34 ? (w - 0.34) * 190 : 0;
                r = 26 * k + hi; g = 112 * k + hi * 1.25; b = 134 * k + hi * 1.3;
            } else if (mt !== 5) {
                if (sun > 0) sun *= cloudShade(wx * 0.55 + clx, wz * 0.55 + clz, cover);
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
                if (dep < 2.4) {
                    const mu = u * MAP_S - 0.5, mv = v * MAP_S - 0.5, mi = mu | 0, mj = mv | 0, m = mj * MAP_N + mi;
                    if (seaD < 30 && mi > 0 && mj > 0 && mi < MAP_N - 1 && mj < MAP_N - 1) bed = mix4(alb[m], alb[m + 1], alb[m + MAP_N], alb[m + MAP_N + 1], mu - mi, mv - mj); else bed = alb[((v * MAP_S) | 0) * MAP_N + ((u * MAP_S) | 0)];
                }
            }
            const i1 = ((wx * 2.3 + T * 3.1) & NOISE_MASK) | (((wz * 2.3 + T * 1.7) & NOISE_MASK) << NOISE_SHIFT), i2 = ((wx * 0.62 - T * 1.3) & NOISE_MASK) | (((wz * 0.62 + T * 2.2) & NOISE_MASK) << NOISE_SHIFT);
            let sx, sz, fine = 0;
            if (seaD < 45) {
                // Close to, the waves are blended between table entries, with small ripples added at your feet.
                const u1 = wx * 2.3 + T * 3.1, v1 = wz * 2.3 + T * 1.7, u2 = wx * 0.62 - T * 1.3, v2 = wz * 0.62 + T * 2.2;
                sx = blend(WAVE_X, u1, v1) * 0.55 + blend(WAVE_X, u2, v2); sz = blend(WAVE_Z, u1, v1) * 0.55 + blend(WAVE_Z, u2, v2);
                if (seaD < 34) { const k = (1 - seaD / 34) * 0.55; fine = blend(WAVE_X, wx * 8.5 - T * 5, wz * 8.5 + T * 3) * k; sx += fine; sz += blend(WAVE_Z, wx * 8.5 - T * 5, wz * 8.5 + T * 3) * k; }
            } else { sx = WAVE_X[i1] * 0.55 + WAVE_X[i2]; sz = WAVE_Z[i1] * 0.55 + WAVE_Z[i2]; }
            const nx = sx * nf, nz = sz * nf;
            const il = 1 / Math.sqrt(dx * dx + by * by + dz * dz), ex = dx * il, ey = by * il, ez = dz * il;
            let cs = -(ex * nx + ey + ez * nz); if (cs < 0.02) cs = 0.02;
            const inv = 1 - cs, fr = 0.03 + 0.78 * inv * inv * inv * inv * inv;
            // What the surface mirrors: the sky at the reflected angle.
            let ry = -ey + 1.1 * cs; if (ry > 1) ry = 1; const up = 1 - ry, hz = up * up * up;
            const FR = fogR[i], FG = fogG[i], FB = fogB[i], mr = ZR + (FR - ZR) * hz, mg = ZG + (FG - ZG) * hz, mb = ZB + (FB - ZB) * hz;
            // Body: turquoise over sand, blue where it is deep.
            const cl = 1 / (1 + dep * 0.55 + dep * dep * 0.09);
            let r = (12 + 34 * cl) * lit, g = (62 + 92 * cl) * litG, b = (92 + 66 * cl) * litB;
            if (dep < 2.4) { const s = 1 - dep / 2.4, see = s * s * 0.9, ca = 1 + (seaD < 45 ? sx * sz * 0.3 : WAVE_X[i1] * WAVE_Z[i2] * 0.4); r += ((bed & 255) * lit * ca - r) * see; g += (((bed >> 8) & 255) * litG * ca - g) * see; b += (((bed >> 16) & 255) * litB * ca - b) * see; }
            r += (mr - r) * fr; g += (mg - g) * fr; b += (mb - b) * fr;
            // Sun or moon on the ripples. Far out, a sheen broken into glitter. Close to, that would light
            // whole swells at once, so there it is a faint sheen with small sparks that come and go.
            let sp = (ex + nx * 1.7) * dxS - ey * dyS + (ez + nz * 1.7) * dzS;
            if (sp > 0.9) {
                const far = seaD < 32 ? 0 : seaD > 56 ? 1 : (seaD - 32) / 24; let k = (sp - 0.9) * 10; if (k > 1) k = 1;
                let q = 0;
                if (far > 0) { const c = NOISE[((wx * 5 + T * 5) & NOISE_MASK) | (((wz * 5 - T * 4) & NOISE_MASK) << NOISE_SHIFT)]; q = k * k * k * (c > 0.25 ? 0.75 : 0.22 + (c > 0 ? c : 0)) * far; }
                if (far < 1) { const c = blend(NOISE, wx * 37 + T * 13, wz * 37 - T * 9) + blend(NOISE, wx * 43 - T * 11, wz * 43 + T * 15); 
                    // The pattern has a size of its own, so at your feet a finer one takes over or the sparks turn to confetti.
                    const at = seaD > 13 ? 0 : seaD < 6 ? 1 : (13 - seaD) / 7; let g0 = at < 1 ? c : 0, g1 = 0;
                    if (at > 0) g1 = blend(NOISE, wx * 97 + T * 37, wz * 97 - T * 29) + blend(NOISE, wx * 113 - T * 31, wz * 113 + T * 41);
                    g0 = g0 > 0.85 ? (g0 > 1.35 ? 0.5 : g0 - 0.85) * 1.7 : 0; g1 = g1 > 0.95 ? (g1 > 1.5 ? 0.55 : g1 - 0.95) ** 2 * 2.4 : 0;
                    q += (k * k * 0.1 + (g0 * (1 - at) + g1 * at) * k * k) * (1 - far); }
                q *= gl; r += XR * q; g += XG * q; b += XB * q;
                if (r > 236) r = 236; if (g > 236) g = 236; if (b > 236) b = 236;
            }
            // Foam: a lace that comes in with each wave and thins out behind it.
            if (dep < 1.5) {
                const lace = seaD < 45 ? blend(NOISE, wx * 7 + nx * 20, wz * 7 + nz * 20) * 1.15 + (seaD < 16 ? blend(NOISE, wx * 23, wz * 23 + nx * 30) * 0.5 : 0) : NOISE[((wx * 7 + nx * 20) & NOISE_MASK) | (((wz * 7 + nz * 20) & NOISE_MASK) << NOISE_SHIFT)], wob = blend(NOISE, wx * 0.35, wz * 0.35);
                const ph = dep * 2.3 + T * 0.24 + wob * 0.55, fp = ph - Math.floor(ph);
                let fo = (1 - dep / 1.5) * (fp < 0.16 ? fp * 6.2 : (1 - fp) * 0.78) + lace * 0.42 - 0.3 + (dep < 0.12 ? (0.12 - dep) * 1.6 : 0);
                // Lace, not paint: never solid, always broken up, and thinning to a wet sheen on the last of the sand.
                if (fo > 0) { fo = fo * 1.7; if (fo > 0.74) fo = 0.74; fo *= 0.72 + lace * 0.42; if (dep < 0.07) fo *= 0.35 + dep * 9.3; if (fo < 0) fo = 0; r += (238 * lit - r) * fo; g += (242 * litG - g) * fo; b += (240 * litB - b) * fo; }
            }
            r += (FR - r) * fog; g += (FG - g) * fog; b += (FB - b) * fog;
            const p = pack(r, g, b, dith + (i & 1) * 0.25);
            out[row + i] = p;
            if (step === 2) { if (i > x) out[row + i - 1] = 0xff000000 | (((prev & 0xfefefe) >>> 1) + ((p & 0xfefefe) >>> 1) + (prev & p & 0x010101)); if (i + 1 < xe) out[row + i + 1] = p; prev = p; }
        }
    }

    /** The pixels left out above, blended from the worked-out ones on either side or at the corners. */
    _fillIn(out) {
        const { W } = this, rows = this.y1 - this.y0;
        for (let y = 0; y < rows - 1; y++) {
            const odd = y & 1;
            for (let x = 1, o = y * W + x, step = odd ? 1 : 2; x < W - 1; x += step, o += step) {
                if (out[o] !== 0) continue;
                if (odd === 0) out[o] = mid(out[o - 1], out[o + 1]);
                else if ((x & 1) === 0) out[o] = mid(out[o - W], out[o + W]);
                else out[o] = mid(mid(out[o - W - 1], out[o + W + 1]), mid(out[o - W + 1], out[o + W - 1]));
            }
        }
    }

    /** Stars are points, drawn one by one over open sky: the bright ones first, as the light goes. */
    _stars(out) {
        const { W, y0, y1, zb, env, f } = this, hw = W / 2, hh = this.H / 2, T = env.t, cX = this.cx * 0.05 + T * 1.1 + env.skyX, cZ = this.cz * 0.05 + T * 0.55 + env.skyZ, big = W > 700;
        for (let i = 0, j = 0; i < STAR_N; i++, j += 4) {
            const x = STARS[j], y = STARS[j + 1], z = STARS[j + 2], b = STARS[j + 3], Z = x * this.Fx + y * this.Fy + z * this.Fz; if (Z < 0.1) continue;
            const px = (hw + (x * this.Rx + z * this.Rz) / Z * f) | 0, py = (hh - (x * this.Ux + y * this.Uy + z * this.Uz) / Z * f) | 0; if (px < 1 || px >= W - 1 || py < y0 || py >= y1) continue;
            const o = (py - y0) * W + px; if (zb[o] > 0) continue;
            let a = (env.night - 0.95 + b * 0.5) * 3; if (a <= 0) continue; if (a > 1) a = 1;
            const q = 73.6 / (y + 0.06), c = CLOUD[((x * q + cX) & CLOUD_MASK) | (((z * q + cZ) & CLOUD_MASK) << CLOUD_SHIFT)] - env.cover; if (c > 0) a *= Math.max(0, 1 - c * 9);
            a *= b * (0.8 + 0.2 * Math.sin(T * (1.5 + b * 2) + i)) * (y < 0.2 ? y * 5 : 1); const l = a * 235, w = i % 5 === 0 ? 0.8 : 1, k = i % 7 === 0 ? 0.78 : 1;
            const add = (p, m) => { const v = out[p], R = (v & 255) + l * m * w, G = ((v >> 8) & 255) + l * m * 0.94, B = ((v >> 16) & 255) + l * m * k; out[p] = 0xff000000 | ((B > 255 ? 255 : B) << 16) | ((G > 255 ? 255 : G) << 8) | (R > 255 ? 255 : R); };
            add(o, 1); if (b > 0.72) { const s = big ? 0.42 : 0.22; if (zb[o - 1] === 0) add(o - 1, s); if (zb[o + 1] === 0) add(o + 1, s); if (py > y0) add(o - W, s); if (py < y1 - 1) add(o + W, s); }
        }
    }

    _sky(row, x, xe, bx, by, bz) {
        const { out, f, cx, cz, Rx, Rz, fogR, fogG, fogB, env, dith } = this;
        const hw = this.W / 2, T = env.t, night = env.night, cover = env.cover, dS = env.disc, X = env.discCol, XR = X[0], XG = X[1], XB = X[2], dxS = dS[0], dyS = dS[1], dzS = dS[2];
        const ZR = env.zenith[0], ZG = env.zenith[1], ZB = env.zenith[2], CR = env.cloudCol[0], CG = env.cloudCol[1], CB = env.cloudCol[2], DR = env.cloudDark[0], DG = env.cloudDark[1], DB = env.cloudDark[2];
        const cX = cx * 0.05 + T * 1.1 + env.skyX, cZ = cz * 0.05 + T * 0.55 + env.skyZ, ox = (env.sun[0] * 9) | 0, oz = (env.sun[2] * 9) | 0, halo = env.halo, dr = env.discR, de = env.discE;
        let prev = 0;
        for (let i = x; i < xe; i += 2) {
            const sX = (i + 0.5 - hw) / f, dx = bx + Rx * sX, dz = bz + Rz * sX, il = 1 / Math.sqrt(dx * dx + by * by + dz * dz);
            let e = by * il; if (e < 0) e = 0;
            const up = 1 - e, hz = up * up * up * (0.4 + 0.6 * up * up);
            let r = ZR + (fogR[i] - ZR) * hz, g = ZG + (fogG[i] - ZG) * hz, b = ZB + (fogB[i] - ZB) * hz;
            const c = (dx * dxS + by * dyS + dz * dzS) * il;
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
                    const n3 = CLOUD[((u0 * 3 + 91) & CLOUD_MASK) | (((v0 * 3 + 17) & CLOUD_MASK) << CLOUD_SHIFT)];      // billows inside the big ones
                    let s = n1 * 0.85 + (n2 > 0 ? n2 * 1.05 : 0) + n3 * 0.34 - 0.03; if (s < 0) s = 0; if (s > 1) s = 1;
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

    /**
     * Smooth the outlines. Where depth jumps, find which way the edge runs from the brightness around
     * the pixel and average along it: a long, shallow staircase becomes a slope, and nothing off an
     * edge is touched.
     */
    _soften(out) {
        const { W, zb, n } = this, rows = this.y1 - this.y0;
        if (!this.copy || this.copy.length < n) this.copy = new Uint32Array(n);
        const C = this.copy; C.set(out.length === n ? out : out.subarray(0, n));
        const at = (x, y) => C[(y < 0 ? 0 : y >= rows ? rows - 1 : y) * W + (x < 0 ? 0 : x >= W ? W - 1 : x)];
        const half = (p, q) => ((p & 0xfefefe) >>> 1) + ((q & 0xfefefe) >>> 1);
        for (let y = 1; y < rows - 1; y++) {
            for (let x = 1, o = y * W + 1; x < W - 1; x++, o++) {
                const w = zb[o], t = w * 0.07 + 1e-4, h = zb[o - 1] - zb[o + 1], v = zb[o - W] - zb[o + W];
                if (h <= t && h >= -t && v <= t && v >= -t) continue;
                const a = (C[o - W - 1] >> 8) & 255, b = (C[o - W + 1] >> 8) & 255, c = (C[o + W - 1] >> 8) & 255, d = (C[o + W + 1] >> 8) & 255, m = (C[o] >> 8) & 255;
                let dx = c + d - a - b, dy = a + c - b - d;
                const lo = Math.min(a, b, c, d, m), hi = Math.max(a, b, c, d, m); if (hi - lo < 10) continue;
                const k = 1 / (Math.min(dx < 0 ? -dx : dx, dy < 0 ? -dy : dy) + Math.max((a + b + c + d) * 0.031, 2));
                dx *= k; dy *= k; if (dx > 6) dx = 6; if (dx < -6) dx = -6; if (dy > 6) dy = 6; if (dy < -6) dy = -6;
                const px = x + 0.5, py = y + 0.5, near = half(at((px - dx / 6) | 0, (py - dy / 6) | 0), at((px + dx / 6) | 0, (py + dy / 6) | 0)), long = half(near, half(at((px - dx / 2) | 0, (py - dy / 2) | 0), at((px + dx / 2) | 0, (py + dy / 2) | 0)));
                const g = (long >> 8) & 255, e = g < lo || g > hi ? near : long;
                out[o] = 0xff000000 | half(half(e, C[o]), half(e, half(half(C[o - 1], C[o + 1]), half(C[o - W], C[o + W]))));
            }
        }
    }
}
