// A software rasterizer. Every pixel of the road is drawn here, in JavaScript, into one ImageData at a low
// resolution that the page scales up with no smoothing. No WebGL, no library.
//
//   tri(9 coords, r, g, b, flags)   one world-space triangle, flat-lit per face, lamp-lit and fogged per vertex
//   post()                          ordered dither to a few levels per channel, film grain, vignette
//
// World space: x right, y up, z forward (the road's own frame, see js/sim/track.js). The camera looks along
// its own +z, so a view-space point (x, y, z) lands at (W/2 + x/z·f, H/2 - y/z·f). Depth is 1/z, which
// interpolates linearly across the screen, kept in a Float32Array (nearer = larger).

export const EMIT = 1;        // ignores light; fogs less
export const CULL = 2;        // drop when facing away (only for closed shapes wound outward)
export const DOOR = 4;        // screen-door transparency: every other pixel, in a checker
export const NOFOG = 8;
export const NOLAMP = 16;

const NEAR = 0.35;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);

export class Raster {
    constructor() {
        this.W = 0; this.H = 0;
        this.eye = [0, 0, 0]; this.r = [1, 0, 0]; this.u = [0, 1, 0]; this.f = [0, 0, 1];
        this.focal = 100;
        this.L = {
            amb: [0.2, 0.2, 0.25], sunDir: [0.3, 0.8, -0.5], sun: [0.3, 0.3, 0.35],
            fog: [40, 44, 52], fogNear: 20, fogFar: 140,
            lamp: null, flash: null,
        };
        this.levels = 24;
        this.grain = 10;
        this.frame = 0;
        this.tris = 0;
        // scratch for clipping: up to 4 vertices of x, y, z (view), r, g, b
        this.cv = new Float32Array(4 * 6);
        this.tv = new Float32Array(3 * 6);
    }

    resize(W, H) {
        if (W === this.W && H === this.H) return;
        this.W = W; this.H = H;
        this.img = new ImageData(W, H);
        this.buf = new Uint32Array(this.img.data.buffer);
        this.px = this.img.data;
        this.depth = new Float32Array(W * H);
        // vignette, per pixel, and a tile of grain noise
        this.vig = new Float32Array(W * H);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const dx = (x / W - 0.5) * 1.6, dy = (y / H - 0.5) * 1.6;
            this.vig[y * W + x] = Math.max(0.35, 1 - (dx * dx + dy * dy) * 0.55);
        }
        let s = 12345;
        this.noise = new Float32Array(W * H + 4096);
        for (let i = 0; i < this.noise.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; this.noise[i] = (s / 0x7fffffff) - 0.5; }
    }

    /** Point the camera: eye, a point to look at, and a focal length in pixels. */
    camera(ex, ey, ez, tx, ty, tz, focal, roll = 0) {
        let fx = tx - ex, fy = ty - ey, fz = tz - ez;
        let l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
        // right = up × forward, with up = world y (tilted by roll)
        const ux0 = Math.sin(roll), uy0 = Math.cos(roll);
        let rx = uy0 * fz, ry = -ux0 * fz, rz = ux0 * fy - uy0 * fx;
        l = Math.hypot(rx, ry, rz) || 1; rx /= l; ry /= l; rz /= l;
        const ux = fy * rz - fz * ry, uy = fz * rx - fx * rz, uz = fx * ry - fy * rx;
        this.eye[0] = ex; this.eye[1] = ey; this.eye[2] = ez;
        this.r[0] = rx; this.r[1] = ry; this.r[2] = rz;
        this.u[0] = ux; this.u[1] = uy; this.u[2] = uz;
        this.f[0] = fx; this.f[1] = fy; this.f[2] = fz;
        this.focal = focal;
    }

    /** World → screen, or null behind the camera. Returns [sx, sy, z]. */
    project(x, y, z) {
        const dx = x - this.eye[0], dy = y - this.eye[1], dz = z - this.eye[2];
        const vz = dx * this.f[0] + dy * this.f[1] + dz * this.f[2];
        if (vz < NEAR) return null;
        const vx = dx * this.r[0] + dy * this.r[1] + dz * this.r[2];
        const vy = dx * this.u[0] + dy * this.u[1] + dz * this.u[2];
        return [this.W / 2 + vx / vz * this.focal, this.H / 2 - vy / vz * this.focal, vz];
    }

    /** Clear to a vertical sky gradient (top colour → horizon colour at row hy). */
    sky(top, hor, hy) {
        const { W, H, buf, depth } = this;
        depth.fill(0);
        for (let y = 0; y < H; y++) {
            const t = Math.max(0, Math.min(1, y / Math.max(1, hy)));
            const k = t * t;
            const r = top[0] + (hor[0] - top[0]) * k, g = top[1] + (hor[1] - top[1]) * k, b = top[2] + (hor[2] - top[2]) * k;
            const c = 0xff000000 | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
            buf.fill(c, y * W, y * W + W);
        }
        // fog above the horizon fades toward the sky behind, not the horizon's colour, so a tall thing far off
        // melts into the sky instead of standing there as a flat silhouette that appears all at once
        this.skyTop = top; this.skyHor = hor; this.skyHy = Math.max(1, hy);
        this.tris = 0;
    }

    /** One triangle in world space. Colour 0..1. */
    tri(ax, ay, az, bx, by, bz, cx, cy, cz, cr, cg, cb, flags = 0) {
        const E = this.eye;
        // face normal and facing
        const e1x = bx - ax, e1y = by - ay, e1z = bz - az, e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
        let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
        const nl = Math.hypot(nx, ny, nz);
        if (nl < 1e-9) return;
        nx /= nl; ny /= nl; nz /= nl;
        const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, mz = (az + bz + cz) / 3;
        const facing = nx * (E[0] - mx) + ny * (E[1] - my) + nz * (E[2] - mz);
        if (facing < 0) {
            if (flags & CULL) return;
            nx = -nx; ny = -ny; nz = -nz;
        }
        // to view space
        const R = this.r, U = this.u, F = this.f, tv = this.tv;
        let behind = 0, far = 0;
        const L = this.L;
        const P = this.P || (this.P = new Float32Array(9));
        P[0] = ax; P[1] = ay; P[2] = az; P[3] = bx; P[4] = by; P[5] = bz; P[6] = cx; P[7] = cy; P[8] = cz;
        // face light
        let lr, lg, lb;
        if (flags & EMIT) { lr = cr * 255; lg = cg * 255; lb = cb * 255; }
        else {
            const d = Math.max(0, nx * L.sunDir[0] + ny * L.sunDir[1] + nz * L.sunDir[2]);
            lr = cr * 255 * (L.amb[0] + L.sun[0] * d);
            lg = cg * 255 * (L.amb[1] + L.sun[1] * d);
            lb = cb * 255 * (L.amb[2] + L.sun[2] * d);
        }
        for (let i = 0; i < 3; i++) {
            const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2];
            const dx = px - E[0], dy = py - E[1], dz = pz - E[2];
            const vx = dx * R[0] + dy * R[1] + dz * R[2];
            const vy = dx * U[0] + dy * U[1] + dz * U[2];
            const vz = dx * F[0] + dy * F[1] + dz * F[2];
            if (vz < NEAR) behind++;
            if (vz > L.fogFar) far++;
            let r = lr, g = lg, b = lb;
            if (!(flags & (EMIT | NOLAMP))) {
                const lamp = L.lamp;
                if (lamp) {
                    const qx = px - lamp.x, qy = py - lamp.y, qz = pz - lamp.z;
                    const ql = Math.hypot(qx, qy, qz) || 1;
                    const cos = (qx * lamp.dx + qy * lamp.dy + qz * lamp.dz) / ql;
                    if (cos > lamp.cos0) {
                        const cone = Math.min(1, (cos - lamp.cos0) / (lamp.cos1 - lamp.cos0));
                        const att = lamp.power / (1 + (ql / lamp.range) * (ql / lamp.range));
                        const lam = Math.max(0.55, -(qx * nx + qy * ny + qz * nz) / ql);
                        const k = cone * cone * att * lam;
                        r += cr * 255 * lamp.r * k; g += cg * 255 * lamp.g * k; b += cb * 255 * lamp.b * k;
                    }
                }
                const fl = L.flash;
                if (fl && fl.power > 0.01) {
                    const qx = px - fl.x, qy = py - fl.y, qz = pz - fl.z;
                    const k = fl.power / (1 + (qx * qx + qy * qy + qz * qz) / (fl.range * fl.range));
                    r += cr * 255 * fl.r * k; g += cg * 255 * fl.g * k; b += cb * 255 * fl.b * k;
                }
            }
            if (!(flags & NOFOG)) {
                let t = (vz - L.fogNear) / (L.fogFar - L.fogNear);
                t = t < 0 ? 0 : t > 1 ? 1 : t;
                t = t * (2 - t);
                // lights cut through the fog a little, but are gone by its far edge (where they stop being drawn)
                if (flags & EMIT) t *= 0.75 + 0.25 * t * t;
                let fr = L.fog[0], fg = L.fog[1], fb = L.fog[2];
                const top = this.skyTop;
                if (top && vz > NEAR) {
                    const sy = this.H / 2 - vy / vz * this.focal;
                    if (sy < this.skyHy) {
                        const hor = this.skyHor, q = sy > 0 ? sy / this.skyHy : 0, k = q * q;
                        fr = top[0] + (hor[0] - top[0]) * k; fg = top[1] + (hor[1] - top[1]) * k; fb = top[2] + (hor[2] - top[2]) * k;
                    }
                }
                r += (fr - r) * t; g += (fg - g) * t; b += (fb - b) * t;
            }
            const o = i * 6;
            tv[o] = vx; tv[o + 1] = vy; tv[o + 2] = vz;
            tv[o + 3] = r > 255 ? 255 : r; tv[o + 4] = g > 255 ? 255 : g; tv[o + 5] = b > 255 ? 255 : b;
        }
        if (behind === 3 || (far === 3 && !(flags & NOFOG))) return;
        this.tris++;
        if (behind === 0) { this._proj(tv, 3, flags); return; }
        // clip against the near plane: walk the edges, keep the front, add crossings
        const cv = this.cv;
        let n = 0;
        for (let i = 0; i < 3; i++) {
            const a = i * 6, b = ((i + 1) % 3) * 6;
            const za = tv[a + 2], zb = tv[b + 2];
            if (za >= NEAR) { for (let k = 0; k < 6; k++) cv[n * 6 + k] = tv[a + k]; n++; }
            if ((za >= NEAR) !== (zb >= NEAR)) {
                const t = (NEAR - za) / (zb - za);
                for (let k = 0; k < 6; k++) cv[n * 6 + k] = tv[a + k] + (tv[b + k] - tv[a + k]) * t;
                n++;
            }
        }
        if (n >= 3) this._proj(cv, n, flags);
    }

    _proj(v, n, flags) {
        const W2 = this.W / 2, H2 = this.H / 2, f = this.focal;
        const s = this._s || (this._s = new Float32Array(4 * 6));
        let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
        for (let i = 0; i < n; i++) {
            const o = i * 6, z = v[o + 2];
            const x = W2 + v[o] / z * f, y = H2 - v[o + 1] / z * f;
            s[o] = x; s[o + 1] = y; s[o + 2] = 1 / z; s[o + 3] = v[o + 3]; s[o + 4] = v[o + 4]; s[o + 5] = v[o + 5];
            if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
        }
        if (maxx < 0 || minx > this.W || maxy < 0 || miny > this.H) return;
        for (let i = 1; i < n - 1; i++) this._fill(s, 0, i * 6, (i + 1) * 6, flags);
    }

    /** Scanline fill of one screen triangle; Gouraud colour, 1/z depth. */
    _fill(s, A, B, C, flags) {
        // sort by y
        if (s[B + 1] < s[A + 1]) { const t = A; A = B; B = t; }
        if (s[C + 1] < s[A + 1]) { const t = A; A = C; C = t; }
        if (s[C + 1] < s[B + 1]) { const t = B; B = C; C = t; }
        const y0 = s[A + 1], y1 = s[B + 1], y2 = s[C + 1];
        if (y2 - y0 < 1e-6) return;
        const { W, H, buf, depth } = this;
        const door = flags & DOOR, odd = this.frame & 1;
        let ys = Math.max(0, Math.ceil(y0 - 0.5)), ye = Math.min(H - 1, Math.ceil(y2 - 0.5) - 1);
        const inv02 = 1 / (y2 - y0);
        for (let py = ys; py <= ye; py++) {
            const yc = py + 0.5;
            const t = (yc - y0) * inv02;
            let xa = s[A] + (s[C] - s[A]) * t, za = s[A + 2] + (s[C + 2] - s[A + 2]) * t;
            let ra = s[A + 3] + (s[C + 3] - s[A + 3]) * t, ga = s[A + 4] + (s[C + 4] - s[A + 4]) * t, ba = s[A + 5] + (s[C + 5] - s[A + 5]) * t;
            let P, Q, u;
            if (yc < y1) { P = A; Q = B; u = y1 - y0 > 1e-6 ? (yc - y0) / (y1 - y0) : 0; }
            else { P = B; Q = C; u = y2 - y1 > 1e-6 ? (yc - y1) / (y2 - y1) : 1; }
            let xb = s[P] + (s[Q] - s[P]) * u, zb = s[P + 2] + (s[Q + 2] - s[P + 2]) * u;
            let rb = s[P + 3] + (s[Q + 3] - s[P + 3]) * u, gb = s[P + 4] + (s[Q + 4] - s[P + 4]) * u, bb = s[P + 5] + (s[Q + 5] - s[P + 5]) * u;
            if (xb < xa) {
                let k = xa; xa = xb; xb = k; k = za; za = zb; zb = k;
                k = ra; ra = rb; rb = k; k = ga; ga = gb; gb = k; k = ba; ba = bb; bb = k;
            }
            const dx = xb - xa;
            if (dx < 1e-6) continue;
            const xs = Math.max(0, Math.ceil(xa - 0.5)), xe = Math.min(W - 1, Math.ceil(xb - 0.5) - 1);
            if (xe < xs) continue;
            const idx = 1 / dx;
            const dz = (zb - za) * idx, dr = (rb - ra) * idx, dg = (gb - ga) * idx, db = (bb - ba) * idx;
            const o = xs + 0.5 - xa;
            let z = za + dz * o, r = ra + dr * o, g = ga + dg * o, b = ba + db * o;
            let i = py * W + xs;
            for (let px = xs; px <= xe; px++, i++) {
                if (z > depth[i] && !(door && ((px + py + odd) & 1))) {
                    depth[i] = z;
                    buf[i] = 0xff000000 | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
                }
                z += dz; r += dr; g += dg; b += db;
            }
        }
    }

    /** A line with depth (tracers, rain from the car's lamps): world points, colour 0..255, alpha 0..1. */
    line(x0, y0, z0, x1, y1, z1, r, g, b, a = 1) {
        const p = this.project(x0, y0, z0), q = this.project(x1, y1, z1);
        if (!p || !q) return;
        this.line2(p[0], p[1], 1 / p[2], q[0], q[1], 1 / q[2], r, g, b, a);
    }

    /** A screen-space line; iz0/iz1 are depths (1/z), 0 to draw over everything. */
    line2(x0, y0, iz0, x1, y1, iz1, r, g, b, a = 1) {
        const { W, H, px, depth } = this;
        const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
        if (n > 600) return;
        for (let i = 0; i <= n; i++) {
            const t = n ? i / n : 0;
            const x = (x0 + (x1 - x0) * t) | 0, y = (y0 + (y1 - y0) * t) | 0;
            if (x < 0 || y < 0 || x >= W || y >= H) continue;
            const k = y * W + x, iz = iz0 + (iz1 - iz0) * t;
            if (iz && iz < depth[k]) continue;
            const o = k * 4;
            px[o] += (r - px[o]) * a; px[o + 1] += (g - px[o + 1]) * a; px[o + 2] += (b - px[o + 2]) * a;
        }
    }

    /** A soft dot (sparks, flashes, ash): world position, radius in px at 10 m. */
    dot(x, y, z, size, r, g, b, a = 1, fog = true) {
        const p = this.project(x, y, z);
        if (!p) return;
        if (fog) {
            // a glow fades out with distance and is gone at the fog's far edge, never popping in
            const L = this.L, t = (p[2] - L.fogNear) / (L.fogFar - L.fogNear);
            if (t >= 1) return;
            if (t > 0) a *= 1 - t * t;
        }
        const rad = Math.max(0.5, size * 10 / p[2]);
        this.dot2(p[0], p[1], 1 / p[2], rad, r, g, b, a);
    }

    dot2(cx, cy, iz, rad, r, g, b, a = 1) {
        const { W, H, px, depth } = this;
        const x0 = Math.max(0, Math.floor(cx - rad)), x1 = Math.min(W - 1, Math.ceil(cx + rad));
        const y0 = Math.max(0, Math.floor(cy - rad)), y1 = Math.min(H - 1, Math.ceil(cy + rad));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
            if (d > 1) continue;
            const k = y * W + x;
            if (iz && iz < depth[k]) continue;
            const aa = a * (1 - d * d), o = k * 4;
            px[o] += (r - px[o]) * aa; px[o + 1] += (g - px[o + 1]) * aa; px[o + 2] += (b - px[o + 2]) * aa;
        }
    }

    /** Tint the whole frame toward a colour (damage flashes, the end's dawn). */
    tint(r, g, b, a) {
        if (a <= 0.003) return;
        const px = this.px;
        for (let o = 0, n = px.length; o < n; o += 4) {
            px[o] += (r - px[o]) * a; px[o + 1] += (g - px[o + 1]) * a; px[o + 2] += (b - px[o + 2]) * a;
        }
    }

    /** Dither down to a few levels per channel, add grain and the vignette. */
    post() {
        const { W, H, px, vig, noise } = this;
        const q = 255 / (this.levels - 1), iq = 1 / q, gr = this.grain;
        const off = ((this.frame * 7919) % 4096) | 0;
        this.frame++;
        for (let y = 0, k = 0; y < H; y++) {
            const by = (y & 3) << 2;
            for (let x = 0; x < W; x++, k++) {
                const o = k * 4, v = vig[k], n = noise[k + off] * gr, d = BAYER[by | (x & 3)];
                let r = px[o] * v + n, g = px[o + 1] * v + n, b = px[o + 2] * v + n * 1.1;
                r = Math.floor(r * iq + 0.5 + d) * q; g = Math.floor(g * iq + 0.5 + d) * q; b = Math.floor(b * iq + 0.5 + d) * q;
                px[o] = r; px[o + 1] = g; px[o + 2] = b;
            }
        }
    }
}
