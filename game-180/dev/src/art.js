// Hearthbloom: procedural pixel art. Every sprite, icon, tile and dungeon texture is drawn here,
// pixel by pixel, onto offscreen canvases at startup. No anti-aliasing anywhere.

const Art = (() => {
    const INK = '#4a3440';
    const hexRgb = (h) => { if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const rgbHex = (r, g, b) => '#' + ((1 << 24) | (clampB(r) << 16) | (clampB(g) << 8) | clampB(b)).toString(16).slice(1);
    const clampB = (v) => Math.max(0, Math.min(255, Math.round(v)));
    function shade(h, f) { const [r, g, b] = hexRgb(h); return f >= 1 ? rgbHex(r + (255 - r) * (f - 1), g + (255 - g) * (f - 1), b + (255 - b) * (f - 1)) : rgbHex(r * f, g * f, b * f); }
    function mixc(a, b, t) { const A = hexRgb(a), B = hexRgb(b); return rgbHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
    // a stateless hash for texture noise, so the same sprite always comes out the same
    const nz = (x, y, z = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

    // ---------------------------------------------------------------- a pixel buffer
    class Spr {
        constructor(w, h) { this.w = w; this.h = h; this.p = new Array(w * h).fill(null); }
        set(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) this.p[y * this.w + x] = c; }
        clear(x, y) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.p[y * this.w + x] = null; }
        get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.p[y * this.w + x] : null; }
        rect(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c); return this; }
        ell(cx, cy, rx, ry, c, test) {
            for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
                const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
                if (dx * dx + dy * dy <= 1 && (!test || test(x, y))) this.set(x, y, typeof c === 'function' ? c(x, y) : c);
            }
            return this;
        }
        line(x0, y0, x1, y1, c) {
            x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
            const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
            let e = dx + dy;
            for (;;) {
                this.set(x0, y0, c);
                if (x0 === x1 && y0 === y1) break;
                const e2 = 2 * e;
                if (e2 >= dy) { e += dy; x0 += sx; }
                if (e2 <= dx) { e += dx; y0 += sy; }
            }
            return this;
        }
        poly(pts, c) {
            // scanline fill of a polygon, pixel centres
            let y0 = Infinity, y1 = -Infinity;
            for (const [, y] of pts) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
            for (let y = Math.floor(y0); y <= y1; y++) {
                const yc = y + 0.5, xs = [];
                for (let i = 0; i < pts.length; i++) {
                    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
                    if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
                }
                xs.sort((a, b) => a - b);
                for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) this.set(x, y, c);
            }
            return this;
        }
        /** Darken the lower-right edge of every shape and light the upper-left: instant volume. */
        shadeEdges(dark = 0.82, light = 1.12) {
            const src = this.p.slice();
            for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
                const c = src[y * this.w + x];
                if (!c || c === INK) continue;
                const below = y + 1 < this.h ? src[(y + 1) * this.w + x] : null;
                const right = x + 1 < this.w ? src[y * this.w + x + 1] : null;
                const above = y > 0 ? src[(y - 1) * this.w + x] : null;
                if (!below || !right) this.p[y * this.w + x] = shade(c, dark);
                else if (!above) this.p[y * this.w + x] = shade(c, light);
            }
            return this;
        }
        outline(c = INK, diag = false) {
            const src = this.p.slice();
            for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
                if (src[y * this.w + x]) continue;
                const n = (i, j) => i >= 0 && j >= 0 && i < this.w && j < this.h && src[j * this.w + i];
                if (n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1) || (diag && (n(x - 1, y - 1) || n(x + 1, y - 1) || n(x - 1, y + 1) || n(x + 1, y + 1)))) this.p[y * this.w + x] = c;
            }
            return this;
        }
        flip() { const q = this.p.slice(); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.p[y * this.w + x] = q[y * this.w + (this.w - 1 - x)]; return this; }
        draw(o, dx = 0, dy = 0) { for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const c = o.p[y * o.w + x]; if (c) this.set(x + dx, y + dy, c); } return this; }
        silhouette(c) { this.p = this.p.map((v) => (v ? c : null)); return this; }
        canvas() {
            const cv = document.createElement('canvas');
            cv.width = this.w; cv.height = this.h;
            const ctx = cv.getContext('2d');
            const im = ctx.createImageData(this.w, this.h);
            const cache = {};
            for (let i = 0; i < this.p.length; i++) {
                const c = this.p[i];
                if (!c) continue;
                const rgb = cache[c] || (cache[c] = hexRgb(c));
                im.data[i * 4] = rgb[0]; im.data[i * 4 + 1] = rgb[1]; im.data[i * 4 + 2] = rgb[2]; im.data[i * 4 + 3] = 255;
            }
            ctx.putImageData(im, 0, 0);
            return cv;
        }
        /** ABGR words for the dungeon renderer (0 = transparent). */
        words() {
            const out = new Uint32Array(this.w * this.h);
            for (let i = 0; i < this.p.length; i++) {
                const c = this.p[i];
                if (!c) continue;
                const [r, g, b] = hexRgb(c);
                out[i] = (255 << 24 | b << 16 | g << 8 | r) >>> 0;
            }
            return out;
        }
    }

    // ---------------------------------------------------------------- item icons (16 x 16)
    const ICON = {
        berry(s, a, b) { s.ell(5.5, 10, 3, 3, a); s.ell(10.5, 10.5, 3, 3, a); s.ell(8, 6.5, 3, 3, a); s.set(4, 9, '#fff'); s.set(9, 9, '#fff'); s.set(7, 5, '#fff'); s.ell(10, 3, 3, 1.6, b); s.line(8, 3, 8, 5, shade(b, 0.7)); },
        twig(s, a, b) { s.line(2, 13, 13, 3, a); s.line(3, 13, 14, 3, a); s.line(8, 8, 6, 3, a); s.ell(6, 3, 1.8, 1.2, b); s.ell(13, 9, 2, 1.3, b); s.line(10, 6, 13, 9, a); },
        sprig(s, a, b) { s.line(8, 14, 8, 3, b); s.ell(5, 6, 2.6, 1.6, a); s.ell(11, 6, 2.6, 1.6, a); s.ell(5, 10, 2.6, 1.6, a); s.ell(11, 10, 2.6, 1.6, a); s.ell(8, 3, 1.8, 2.2, a); },
        feather(s, a, b) { s.poly([[12, 2], [14, 4], [6, 12], [3, 13], [4, 10]], a); s.line(13, 3, 3, 13, b); for (let i = 0; i < 4; i++) s.set(6 + i * 2, 9 - i * 2, shade(a, 0.8)); },
        mushroom(s, a, b) { s.rect(6, 8, 4, 6, '#f4ecd8'); s.ell(8, 7, 6.5, 4.5, a, (x, y) => y < 9); s.set(5, 5, b); s.set(10, 4, b); s.set(11, 7, b); s.set(7, 3, b); },
        gem(s, a, b) { s.poly([[8, 1.5], [13.5, 7], [8, 14.5], [2.5, 7]], a); s.poly([[8, 1.5], [10, 7], [8, 14.5], [6, 7]], shade(a, 1.15)); s.set(7, 4, b); s.set(6, 5, b); s.set(7, 5, b); },
        flower(s, a, b) { for (let k = 0; k < 5; k++) { const t = (k / 5) * Math.PI * 2 - Math.PI / 2; s.ell(8 + Math.cos(t) * 3.6, 7.5 + Math.sin(t) * 3.6, 2.6, 2.6, a); } s.ell(8, 7.5, 2, 2, b); s.line(8, 11, 8, 15, '#5fa04a'); s.set(9, 13, '#5fa04a'); s.set(10, 12, '#5fa04a'); },
        acorn(s, a, b) { s.ell(8, 10, 4.5, 4.5, b); s.ell(8, 6.5, 5.5, 3, a, (x, y) => y < 8); s.set(8, 2, a); s.set(8, 3, a); s.set(6, 10, '#fff8c0'); s.set(6, 11, '#fff8c0'); },
        clover(s, a, b) { s.ell(5.5, 5.5, 3, 3, a); s.ell(10.5, 5.5, 3, 3, a); s.ell(5.5, 10.5, 3, 3, a); s.ell(10.5, 10.5, 3, 3, a); s.line(8, 8, 12, 15, b); s.set(8, 8, b); s.set(4, 4, shade(a, 1.3)); },
        shell(s, a, b) { s.ell(8, 9, 6, 5, a); s.poly([[8, 2], [11, 6], [5, 6]], a); for (let i = 0; i < 5; i++) s.line(8, 4, 3 + i * 2.5, 13, b); s.rect(4, 13, 9, 1, b); },
        log(s, a, b) { s.poly([[2, 9], [12, 3], [14, 6], [4, 12]], a); s.ell(13, 4.5, 2, 2, b); s.set(13, 4, shade(b, 1.3)); s.line(4, 9, 11, 5, shade(a, 0.8)); },
        star(s, a, b) { const P = []; for (let k = 0; k < 10; k++) { const r = k % 2 ? 2.8 : 6.8, t = (k / 10) * Math.PI * 2 - Math.PI / 2; P.push([8 + Math.cos(t) * r, 8.5 + Math.sin(t) * r]); } s.poly(P, a); s.set(7, 7, INK); s.set(9, 7, INK); s.set(8, 9, b); s.set(6, 5, b); },
        coral(s, a, b) { s.rect(7, 8, 2, 7, a); s.line(8, 9, 3, 4, a); s.line(8, 10, 13, 5, a); s.line(4, 5, 4, 2, a); s.line(12, 6, 13, 2, a); s.line(8, 8, 9, 2, a); for (const [x, y] of [[4, 2], [13, 2], [9, 2], [3, 4]]) s.set(x, y, b); },
        pearl(s, a, b) { s.ell(8, 9, 5, 5, a); s.ell(6.5, 7, 1.6, 1.6, b); s.rect(2, 13, 12, 2, '#e8b8a8'); },
        bottle(s, a, b) { s.ell(8, 10, 4.5, 4.5, a); s.rect(6, 2, 4, 5, a); s.rect(6, 1, 4, 2, '#a8744a'); s.rect(6, 8, 4, 4, b); s.set(7, 9, '#c95a4a'); s.set(5, 8, '#fff'); },
        comb(s, a, b) { s.ell(8, 6, 6, 3.5, a, (x, y) => y < 7); for (let x = 3; x < 14; x += 2) s.rect(x, 7, 1, 6, a); s.set(6, 4, b); s.set(9, 4, b); s.set(11, 5, b); },
        book(s, a, b) { s.rect(3, 2, 10, 12, a); s.rect(12, 3, 2, 11, b); s.rect(5, 5, 5, 2, shade(a, 1.35)); s.rect(3, 2, 2, 12, shade(a, 0.75)); s.set(7, 10, '#f2c46b'); },
        key(s, a, b) { s.ell(5, 5, 3.5, 3.5, a); s.ell(5, 5, 1.4, 1.4, null); s.clear(5, 5); s.clear(4, 5); s.line(7, 7, 13, 13, a); s.line(8, 7, 14, 13, a); s.rect(10, 12, 2, 3, b); s.rect(12, 10, 3, 2, b); },
        crown(s, a, b) { s.poly([[2, 13], [2, 5], [5, 9], [8, 3], [11, 9], [14, 5], [14, 13]], a); s.rect(2, 11, 13, 2, shade(a, 0.8)); s.set(8, 9, b); s.set(5, 11, b); s.set(11, 11, b); s.set(8, 3, '#fff'); },
        cloth(s, a, b) { s.poly([[2, 3], [14, 2], [13, 13], [3, 14]], a); for (let y = 4; y < 13; y += 3) s.line(3, y, 13, y - 1, b); s.set(2, 14, a); s.set(14, 14, a); },
        button(s, a, b) { s.ell(8, 8, 6, 6, a); s.ell(8, 8, 4, 4, shade(a, 0.88)); s.set(6, 7, b); s.set(9, 7, b); s.set(6, 9, b); s.set(9, 9, b); s.set(5, 4, '#fff'); },
        watch(s, a, b) { s.ell(8, 9.5, 5.5, 5.5, a); s.ell(8, 9.5, 4, 4, b); s.rect(7, 1, 2, 3, a); s.line(8, 9, 8, 6, INK); s.line(8, 9, 10, 10, INK); },
        coin(s, a, b) { s.ell(8, 8, 6, 6, a); s.ell(8, 8, 4.5, 4.5, shade(a, 1.1)); s.rect(7, 5, 2, 6, b); s.set(6, 5, b); s.set(9, 10, b); s.set(5, 4, '#fff'); },
        teacup(s, a, b) { s.poly([[2, 6], [13, 6], [11, 13], [4, 13]], a); s.ell(14, 9, 2, 2.4, a); s.clear(14, 9); s.rect(3, 8, 9, 2, b); s.rect(1, 14, 14, 1, shade(a, 0.85)); },
        spool(s, a, b) { s.rect(4, 2, 8, 2, b); s.rect(4, 12, 8, 2, b); s.rect(5, 4, 6, 8, a); for (let y = 5; y < 12; y += 2) s.line(5, y, 10, y, shade(a, 0.8)); s.line(11, 8, 14, 13, a); },
        ore(s, a, b) { s.poly([[3, 13], [2, 8], [5, 4], [10, 3], [14, 7], [13, 13]], a); s.set(6, 7, b); s.set(7, 7, b); s.set(10, 9, b); s.set(11, 6, b); s.set(5, 10, b); s.set(9, 11, b); },
        crystal(s, a, b) { s.poly([[5, 14], [4, 6], [6, 2], [8, 6], [7, 14]], a); s.poly([[8, 14], [9, 5], [11, 1], [13, 5], [12, 14]], shade(a, 1.1)); s.poly([[3, 14], [1, 9], [3, 8], [5, 14]], shade(a, 0.9)); s.set(10, 4, b); s.set(5, 5, b); },
        lantern(s, a, b) { s.rect(4, 4, 8, 9, a); s.rect(5, 5, 6, 7, b); s.rect(3, 3, 10, 1, INK); s.rect(3, 13, 10, 1, INK); s.rect(7, 1, 2, 2, INK); s.set(7, 8, '#fff'); s.set(8, 7, '#fff'); },
        dust(s, a, b) { for (const [x, y, r] of [[5, 5, 1.6], [10, 4, 1.2], [8, 9, 2], [4, 12, 1.2], [12, 11, 1.5], [12, 7, 0.8]]) s.ell(x, y, r, r, a); s.set(8, 6, b); s.set(8, 12, b); s.set(5, 9, b); s.set(11, 9, b); s.set(2, 7, b); s.set(14, 4, b); },
        spoon(s, a, b) { s.ell(11, 5, 3.4, 4, a); s.line(9, 8, 2, 15, b); s.line(10, 8, 3, 15, b); s.set(11, 4, shade(a, 1.25)); },
        ladle(s, a, b) { s.ell(5, 11, 4, 3.5, a); s.line(8, 9, 14, 1, b); s.line(9, 9, 15, 1, b); s.set(4, 10, '#fff'); s.set(12, 4, '#fff'); },
        shield(s, a, b) { s.ell(8, 8, 6.5, 6.5, a); s.ell(8, 8, 3, 3, b); s.set(5, 4, shade(a, 1.3)); s.set(6, 4, shade(a, 1.3)); },
        leafshield(s, a, b) { s.poly([[8, 1], [14, 5], [12, 12], [8, 15], [4, 12], [2, 5]], a); s.line(8, 2, 8, 14, b); s.line(8, 6, 4, 4, b); s.line(8, 6, 12, 4, b); s.line(8, 10, 5, 8, b); s.line(8, 10, 11, 8, b); },
        dagger(s, a, b) { s.poly([[13, 1], [14, 3], [7, 10], [5, 8]], a); s.line(4, 8, 8, 12, INK); s.line(3, 13, 6, 10, b); s.line(2, 14, 4, 12, b); s.set(12, 2, '#fff'); },
        wand(s, a, b) { s.line(2, 14, 10, 6, a); s.line(3, 14, 11, 6, a); ICON.star(s, b, '#fff8d0'); },
        jar(s, a, b) { s.rect(3, 5, 10, 9, a); s.rect(3, 3, 10, 3, b); s.rect(4, 2, 8, 1, b); s.rect(5, 8, 6, 3, '#fff3d6'); s.set(4, 6, shade(a, 1.4)); },
        tea(s, a, b) { s.poly([[2, 7], [12, 7], [10, 13], [4, 13]], b); s.rect(3, 8, 8, 2, a); s.ell(13, 9.5, 1.8, 2, b); s.clear(13, 9); s.set(5, 4, '#e0e0e8'); s.set(6, 3, '#e0e0e8'); s.set(8, 5, '#e0e0e8'); s.set(9, 4, '#e0e0e8'); },
        potion(s, a, b) { s.ell(8, 10, 5, 4.5, a); s.rect(6, 3, 4, 4, '#cfe8f0'); s.rect(6, 2, 4, 1, '#a8744a'); s.set(6, 8, b); s.set(7, 7, b); s.set(10, 11, b); },
        mooncake(s, a, b) { s.ell(8, 8, 6.5, 6, a); s.ell(8, 8, 4, 3.6, shade(a, 1.15)); s.set(8, 6, b); s.set(6, 8, b); s.set(10, 8, b); s.set(8, 10, b); },
        soup(s, a, b) { s.ell(8, 8, 6.5, 2, a); s.poly([[1, 8], [15, 8], [12, 14], [4, 14]], b); s.set(6, 7, '#e05a4a'); s.set(10, 8, '#7cc46a'); s.set(5, 4, '#e0e0e8'); s.set(9, 3, '#e0e0e8'); },
        cookie(s, a, b) { s.ell(8, 8, 6, 6, a); s.set(5, 6, b); s.set(9, 5, b); s.set(10, 9, b); s.set(6, 10, b); s.set(7, 8, '#fff'); s.set(11, 6, '#fff'); },
        muffin(s, a, b) { s.poly([[3, 9], [13, 9], [11, 14], [5, 14]], b); for (let x = 4; x < 13; x += 2) s.line(x, 10, x, 13, shade(b, 0.8)); s.ell(8, 7, 6, 3.5, a); s.ell(8, 4, 1.5, 1.5, '#4fbf5a'); },
        pudding(s, a, b) { s.poly([[3, 14], [5, 4], [11, 4], [13, 14]], a); s.ell(8, 5, 3.4, 1.6, b); s.rect(4, 4, 8, 2, b); s.rect(1, 14, 14, 1, '#e8e0f0'); s.set(6, 9, INK); s.set(10, 9, INK); s.set(8, 10, INK); },
        bow(s, a, b) { s.poly([[8, 7], [2, 3], [2, 11]], a); s.poly([[8, 7], [14, 3], [14, 11]], a); s.ell(8, 7, 1.6, 1.6, b); s.line(7, 8, 5, 14, a); s.line(9, 8, 11, 14, a); },
        bell(s, a, b) { s.poly([[4, 12], [5, 5], [8, 3], [11, 5], [12, 12]], a); s.rect(3, 12, 10, 1, shade(a, 0.8)); s.ell(8, 13.5, 1.4, 1.4, b); s.ell(8, 2.5, 3, 1.4, b, (x, y) => y < 3); },
        pebble(s, a, b) { s.ell(8, 9, 6, 4.5, a); s.ell(6, 7.5, 2, 1.2, b); s.set(10, 11, shade(a, 0.8)); },
        saucer(s, a, b) { s.ell(8, 10, 7, 3, a); s.ell(8, 9.5, 4, 1.6, shade(a, 0.9)); s.set(3, 10, b); s.set(13, 10, b); s.set(8, 12, b); s.set(6, 9, INK); s.set(10, 9, INK); },
        // her finds and your workshop
        scarab(s, a, b) { s.ell(8, 9.5, 4.5, 5, a); s.ell(8, 4.5, 2.6, 2, shade(a, 0.85)); s.line(8, 6, 8, 14, shade(a, 0.7)); s.line(3, 7, 1, 5, INK); s.line(13, 7, 15, 5, INK); s.line(3, 11, 1, 13, INK); s.line(13, 11, 15, 13, INK); s.set(6, 8, b); s.set(10, 8, b); s.set(7, 3, '#fff8d0'); },
        tablet(s, a, b) { s.poly([[3, 2], [13, 3], [12, 14], [3, 13]], a); for (let y = 5; y < 12; y += 2) for (let x = 5; x < 11; x += 2) if ((x + y) % 3) s.set(x, y, b); s.line(12, 4, 11, 8, shade(a, 0.8)); },
        tile(s, a, b) { s.rect(2, 2, 12, 12, a); s.rect(2, 2, 6, 6, b); s.rect(8, 8, 6, 6, b); s.rect(5, 5, 6, 6, '#fff3d6'); s.ell(8, 8, 2, 2, shade(a, 0.8)); },
        astrolabe(s, a, b) { s.ell(8, 9, 6, 6, a); s.ell(8, 9, 4, 4, shade(b, 0.9)); s.line(8, 4, 8, 14, a); s.line(3, 9, 13, 9, a); s.line(5, 12, 11, 6, '#7a4a2a'); s.rect(7, 1, 2, 2, a); },
        scroll(s, a, b) { s.rect(3, 3, 10, 10, a); s.rect(2, 2, 12, 2, shade(a, 0.85)); s.rect(2, 12, 12, 2, shade(a, 0.85)); for (const [x, y] of [[5, 6], [8, 5], [10, 8], [6, 10], [9, 10]]) s.set(x, y, b); s.line(5, 6, 8, 5, b); s.line(8, 5, 10, 8, b); s.set(11, 6, '#e05a5a'); },
        fossil(s, a, b) { s.ell(8, 8.5, 6.5, 6, a); s.line(5, 13, 11, 4, b); for (let i = 0; i < 4; i++) { s.line(6 + i * 1.5, 11 - i * 2, 4 + i * 1.5, 9 - i * 2, b); s.line(7 + i * 1.5, 11 - i * 2, 10 + i * 1.5, 11 - i * 2, b); } },
        mask(s, a, b) { s.ell(8, 8, 6, 6.5, a); s.ell(5.5, 7, 1.6, 1.2, INK); s.ell(10.5, 7, 1.6, 1.2, INK); s.line(5, 11, 8, 12, INK); s.line(8, 12, 11, 11, INK); s.rect(3, 3, 10, 1, b); s.set(8, 2, b); s.set(3, 9, b); s.set(12, 9, b); },
        owl(s, a, b) { s.ell(8, 9, 5, 5.5, a); s.poly([[3, 5], [5, 2], [7, 5]], a); s.poly([[9, 5], [11, 2], [13, 5]], a); s.ell(6, 7, 1.8, 1.8, b); s.ell(10, 7, 1.8, 1.8, b); s.set(6, 7, INK); s.set(10, 7, INK); s.set(8, 9, '#e08a4a'); s.rect(4, 14, 8, 1, shade(a, 0.7)); },
        compass(s, a, b) { s.ell(8, 9, 6, 6, a); s.ell(8, 9, 4.6, 4.6, '#fff8e8'); s.poly([[8, 5], [9, 9], [8, 13], [7, 9]], '#5a6a8a'); s.poly([[8, 5], [9, 9], [7, 9]], b); s.rect(7, 1, 2, 3, a); },
        quill(s, a, b) { s.poly([[14, 1], [12, 8], [6, 12], [8, 6]], a); s.line(13, 2, 5, 13, shade(a, 0.75)); s.line(5, 13, 3, 15, b); s.set(4, 14, b); },
        chime(s, a, b) { s.rect(2, 2, 12, 2, b); for (const [x, l] of [[4, 8], [7, 11], [10, 9], [12, 7]]) { s.line(x, 4, x, 4 + l - 3, '#8a7a6a'); s.rect(x - 1, 4 + l - 3, 2, 3, a); } },
        brooch(s, a, b) { s.ell(8, 8, 6, 6, b); s.ell(8, 8, 4, 4, a); s.set(6, 6, '#fff'); s.set(9, 9, shade(b, 1.2)); s.set(10, 7, '#fff8c0'); },
        locket(s, a, b) { s.line(3, 1, 8, 6, a); s.line(13, 1, 8, 6, a); s.poly([[8, 15], [3, 10], [3, 7], [5, 6], [8, 8], [11, 6], [13, 7], [13, 10]], a); s.ell(8, 10, 2, 2, b); s.set(5, 8, '#fff8d0'); },
        staff(s, a, b) { s.line(3, 15, 11, 5, a); s.line(4, 15, 12, 5, a); s.ell(12, 4, 2.6, 2.6, b); s.set(11, 3, '#fff8d0'); s.set(14, 2, '#fff8d0'); s.set(10, 6, shade(a, 0.7)); },
        fluff(s, a, b) { for (let k = 0; k < 9; k++) { const t = (k / 9) * Math.PI * 2; s.ell(8 + Math.cos(t) * 4, 8.5 + Math.sin(t) * 4, 2.4, 2.4, a); } s.ell(8, 8.5, 4, 4, a); s.set(6, 7, b); s.set(10, 10, b); s.set(9, 6, '#fff'); },
    };
    function iconSpr(id, sil) {
        const it = ITEMS[id];
        const [shape, a, b] = it.icon;
        const s = new Spr(16, 16);
        (ICON[shape] || ICON.pebble)(s, a, b || shade(a, 0.7));
        s.shadeEdges(0.85, 1.08).outline(INK);
        if (sil) s.silhouette(sil);
        return s;
    }
    const iconCache = {};
    function icon(id, sil = false) {
        const k = id + (sil ? ':s' : '');
        return iconCache[k] || (iconCache[k] = iconSpr(id, sil ? '#8f7d6b' : null).canvas());
    }

    // ---------------------------------------------------------------- chibi generator
    const SKIN = ['#ffe3cc', '#f8c9b0', '#e8b088', '#c98a5e', '#9c6440', '#6e4630'];
    const HAIR = ['#f2c46b', '#e07a3c', '#8a4b2a', '#3a3040', '#b79be8', '#f4a3c0', '#5a8a5a', '#e8e6f0'];
    const OUTFIT = ['#d8505e', '#6aa8e0', '#a98ae0', '#6fc4a0', '#8a4a7a', '#6a8a4a', '#f2c046', '#f4e6c8'];
    const EYE = '#3a2a3a';
    const CHEEK = '#f49aa8';
    /**
     * A chibi in any of the generator's looks. size 16 (walking around) or 32 (cards, battles).
     * dir: 0 up (back), 1 right, 2 down (front), 3 left. frame 0/1 steps.
     */
    function chibiSpr(look, size = 16, dir = 2, frame = 0) {
        const s = size / 16, S = new Spr(size, size);
        const skin = SKIN[look.skin] || SKIN[0], hair = HAIR[look.hairColor] || HAIR[0];
        const cloth = OUTFIT[look.outfitColor] || OUTFIT[0], clothD = shade(cloth, 0.8);
        const side = dir === 1 || dir === 3, back = dir === 0;
        const R = (x, y, w, h, c) => S.rect(Math.round(x * s), Math.round(y * s), Math.round(w * s), Math.round(h * s), c);
        const E = (cx, cy, rx, ry, c, t) => S.ell(cx * s, cy * s, rx * s, ry * s, c, t);
        const P = (x, y, c) => R(x, y, 1, 1, c);
        // long hair falls behind the body
        if (look.hairStyle === 2) R(3.5, 6, 9, 7.5, shade(hair, 0.9));
        // feet and legs
        const lf = frame ? -1 : 0, rf = frame ? 0 : -1;
        if (side) { R(6, 14 + lf, 2, 2 - (lf ? 1 : 0), '#6a4a3a'); R(8.5, 14 + rf, 2, 2 - (rf ? 1 : 0), '#7a5a4a'); }
        else { R(5, 14 + lf, 2.5, 2 + lf, '#6a4a3a'); R(8.5, 14 + rf, 2.5, 2 + rf, '#6a4a3a'); }
        // body by outfit
        const o = look.outfit;
        if (o === 2) { S.poly([[4.5 * s, 10 * s], [11.5 * s, 10 * s], [12.5 * s, 15 * s], [3.5 * s, 15 * s]], cloth); R(7.5, 10, 1, 5, clothD); }
        else if (o === 3) { R(5, 10, 6, 2, cloth); S.poly([[5 * s, 12 * s], [11 * s, 12 * s], [12.5 * s, 14.6 * s], [3.5 * s, 14.6 * s]], cloth); R(4, 14, 8, 0.6, clothD); }
        else if (o === 1) { R(5, 10, 6, 4, '#fff3d6'); R(5, 12, 6, 2.5, cloth); R(5.5, 10, 1, 2, cloth); R(9.5, 10, 1, 2, cloth); }
        else if (o === 4) { R(5, 10, 6, 4.2, '#f4ecd8'); R(5, 10, 2, 4.2, cloth); R(9, 10, 2, 4.2, cloth); R(5, 13, 6, 1, '#8a5a34'); }
        else { R(5, 10, 6, 4.2, cloth); R(5, 12.5, 6, 0.8, clothD); }
        // arms
        if (!side) { R(3.8, 10.6, 1.2, 2.4, o === 2 ? cloth : skin); R(11, 10.6, 1.2, 2.4, o === 2 ? cloth : skin); P(3.8, 12.6, skin); P(11.2, 12.6, skin); }
        else R(dir === 1 ? 8.5 : 6.5, 10.8, 1.2, 2.6, skin);
        // head
        E(8, 6.2, 5.4, 4.8, skin);
        // hair
        const top = (x, y) => y < 4.6 * s;
        if (back) E(8, 6, 5.8, 5.2, hair);
        else if (side) {
            E(8, 6, 5.8, 5.2, hair, (x, y) => y < 4.4 * s || (dir === 1 ? x < 6.4 * s : x > 9.6 * s));
        } else {
            const sideTo = [7.6, 10.2, 11, 7.4, 7.4, 8.6][look.hairStyle] || 7.6;
            E(8, 6, 5.9, 5.3, hair, (x, y) => top(x, y) || ((x < 3.9 * s || x >= 12.1 * s) && y < sideTo * s));
            // a fringe with a little part
            P(6, 4.6, hair); P(9, 4.6, hair); P(10, 4.6, hair);
        }
        if (look.hairStyle === 3) { E(3.6, 2.4, 2.1, 2.1, hair); E(12.4, 2.4, 2.1, 2.1, hair); }
        if (look.hairStyle === 4) { for (const x of [4, 7, 10, 12]) S.poly([[(x - 1) * s, 2.4 * s], [(x + 1.2) * s, 2.4 * s], [(x + 0.4) * s, 0]], hair); }
        if (look.hairStyle === 5) { for (const [x, y] of [[2.6, 5], [13.4, 5], [3.4, 2.4], [12.6, 2.4], [6, 1], [10, 1], [2.4, 7.6], [13.6, 7.6]]) E(x, y, 1.5, 1.5, hair); }
        if (look.hairStyle === 2 && !back) { R(2.4, 6, 1.4, 6.5, hair); R(12.2, 6, 1.4, 6.5, hair); }
        // face
        if (!back) {
            const fx = side ? (dir === 1 ? 2 : -2) : 0;
            const eyes = side ? [8 + fx + (dir === 1 ? 1.4 : -1.4)] : [5.6, 10.4];
            for (let i = 0; i < eyes.length; i++) {
                const ex = eyes[i] - 0.5;
                const style = look.eyes === 4 && i === 1 ? 'wink' : ['round', 'happy', 'sparkle', 'sleepy', 'round'][look.eyes] || 'round';
                if (style === 'round') { R(ex, 6.6, 1, 2, EYE); if (s > 1) P(ex, 6.6, '#fff'); }
                else if (style === 'happy') { P(ex - 0.5, 7.6, EYE); P(ex + 0.5, 7.6, EYE); if (s > 1) { P(ex - 1, 8, EYE); P(ex + 1, 8, EYE); } }
                else if (style === 'sparkle') { R(ex - 0.5, 6.4, 2, 2.2, EYE); P(ex - 0.5, 6.4, '#fff'); if (s > 1) S.set(Math.round((ex + 1) * s), Math.round(8 * s), '#8ad0ff'); }
                else if (style === 'sleepy') { R(ex - 0.5, 7.8, 2, 0.6, EYE); }
                else { R(ex - 0.5, 7.6, 2, 0.6, EYE); }
            }
            if (!side) { P(4.2, 8.8, CHEEK); P(11.6, 8.8, CHEEK); R(7.5, 9, 1, 0.6, '#b0505a'); }
            else { P(dir === 1 ? 11 : 4, 8.8, CHEEK); P(dir === 1 ? 10.5 : 5, 9.4, '#b0505a'); }
        }
        // accessories
        const a = look.acc;
        if (a === 1 && !back) { for (let i = 0; i < 6; i++) E(3.5 + i * 1.8, 2.4 + (i === 0 || i === 5 ? 1 : 0), 0.9, 0.9, ['#ff8fb0', '#ffe27a', '#ffffff'][i % 3]); }
        if (a === 1 && back) for (let i = 0; i < 6; i++) E(3.5 + i * 1.8, 2.4, 0.9, 0.9, ['#ff8fb0', '#ffe27a', '#ffffff'][i % 3]);
        if (a === 2) { E(7.4, 1.8, 5, 2, '#c9404a'); P(8, 0, '#8a2a3a'); if (s > 1) S.line(12 * s, 1 * s, 15 * s, -1, '#ffe27a'); }
        if (a === 3) { E(8, 2.6, 5.4, 2.4, '#5a8ad0', (x, y) => y < 3.6 * s); if (!back) R(dir === 3 ? 1.5 : 8, 3.2, 6.4, 1, '#3a6ab0'); }
        if (a === 4) { E(11.6, 2.4, 1.7, 1.3, '#e8506a'); E(14.2, 2.4, 1.7, 1.3, '#e8506a'); P(12.6, 2, '#b02a4a'); }
        if ((a === 5 || a === 9) && !back && !side) { for (const ex of [5.1, 9.9]) { R(ex - 1, 5.8, 3, 0.6, '#c9a040'); R(ex - 1, 8.6, 3, 0.6, '#c9a040'); R(ex - 1, 6, 0.6, 3, '#c9a040'); R(ex + 1.6, 6, 0.6, 3, '#c9a040'); } R(7, 6.6, 2, 0.6, '#c9a040'); }
        if (a === 9 && !back) R(6, 9.2, 4, 0.9, HAIR[7]);
        if (a === 6) { R(2.6, 3.4, 10.8, 1, '#6a4a3a'); if (!back) { E(5.6, 3.6, 1.7, 1.5, '#8ae0d0'); E(10.4, 3.6, 1.7, 1.5, '#8ae0d0'); P(5, 3, '#fff'); P(10, 3, '#fff'); } }
        if (a === 7) { E(8, 3.2, 5.9, 2.8, '#5f9a5a', (x, y) => y < 4.2 * s); if (!back) { P(13.4, 4.4, '#5f9a5a'); P(14.2, 5.2, '#5f9a5a'); } else { P(8, 4.4, '#4a7a4a'); } }
        if (a === 8) { E(8, 1.6, 4.8, 2.4, '#ffffff'); R(4, 2.6, 8, 1.6, '#f4ecd8'); }
        S.shadeEdges(0.86, 1.06).outline(INK);
        return S;
    }
    const chibiCache = new Map();
    function chibi(look, size = 16, dir = 2, frame = 0) {
        const k = JSON.stringify(look) + size + ':' + dir + ':' + frame;
        if (!chibiCache.has(k)) { if (chibiCache.size > 600) chibiCache.clear(); chibiCache.set(k, chibiSpr(look, size, dir, frame).canvas()); }
        return chibiCache.get(k);
    }

    // ---------------------------------------------------------------- pets (12 x 12)
    function petSpr(kind, frame = 0) {
        const S = new Spr(12, 12), y = frame ? -1 : 0;
        if (kind === 0) { S.ell(6, 8 + y, 4, 3.4, '#ffffff'); S.rect(4, 1 + y, 1.5, 5, '#ffffff'); S.rect(7, 1 + y, 1.5, 5, '#ffffff'); S.set(4, 3 + y, '#f4a3c0'); S.set(7, 3 + y, '#f4a3c0'); S.set(5, 7 + y, EYE); S.set(8, 7 + y, EYE); S.set(10, 9 + y, '#ffffff'); }
        else if (kind === 1) { S.ell(6, 8 + y, 4.2, 3.4, '#f0a050'); S.poly([[2, 6 + y], [3, 2 + y], [5, 5 + y]], '#f0a050'); S.poly([[7, 5 + y], [9, 2 + y], [10, 6 + y]], '#f0a050'); S.set(4, 7 + y, EYE); S.set(8, 7 + y, EYE); S.set(6, 8 + y, '#f4a3c0'); S.line(10, 8 + y, 11, 5 + y, '#f0a050'); S.set(3, 9 + y, '#fff3d6'); }
        else if (kind === 2) { S.ell(6, 7.5 + y, 4, 4, '#ffe066'); S.set(4, 6 + y, EYE); S.set(8, 6 + y, EYE); S.set(6, 7 + y, '#f08a3a'); S.set(7, 7 + y, '#f08a3a'); S.set(6, 3 + y, '#ffe066'); S.set(5, 2 + y, '#ffe066'); S.set(4, 11, '#f08a3a'); S.set(8, 11, '#f08a3a'); }
        else { S.ell(6, 8.5 + y * 0.5, 5, 3.4 - y * 0.6, '#7ab8f0'); S.set(4, 8, EYE); S.set(8, 8, EYE); S.set(3, 6, '#ffffff'); S.set(6, 9, '#3a6aa0'); }
        return S.shadeEdges(0.85, 1.08).outline(INK);
    }
    const petCache = {};
    function pet(kind, frame = 0) { const k = kind + ':' + frame; return petCache[k] || (petCache[k] = petSpr(kind, frame).canvas()); }

    // ---------------------------------------------------------------- monsters (32 x 32)
    function eyes(S, x1, x2, y, sleepy = false) {
        for (const x of [x1, x2]) {
            if (sleepy) S.rect(x - 1, y + 1, 3, 1, EYE);
            else { S.rect(x, y, 2, 3, EYE); S.set(x, y, '#fff'); }
        }
        S.rect(x1 - 2, y + 3, 2, 1, CHEEK); S.rect(x2 + 2, y + 3, 2, 1, CHEEK);
    }
    const MON = {
        slime(S) {
            S.ell(16, 21, 12, 9, '#ffd98a');
            S.ell(16, 17, 10.5, 5, '#a86a3a', (x, y) => y < 17);
            for (const [x, l] of [[8, 3], [12, 5], [19, 4], [23, 2]]) S.rect(x, 16, 2, l, '#a86a3a');
            S.set(13, 12, '#e8b080'); S.set(14, 12, '#e8b080');
            eyes(S, 11, 19, 20);
            S.rect(15, 25, 2, 1, '#b0505a');
        },
        bat(S) {
            S.poly([[9, 15], [1, 9], [3, 17], [1, 22], [8, 21]], '#6a3a6a');
            S.poly([[23, 15], [31, 9], [29, 17], [31, 22], [24, 21]], '#6a3a6a');
            S.ell(16, 18, 8.5, 8.5, '#c83a6a');
            for (const [x, y] of [[12, 14], [19, 13], [21, 20], [11, 21], [16, 23]]) S.set(x, y, '#ffd0e0');
            S.ell(16, 9, 4, 2, '#5fa04a'); S.rect(16, 7, 1, 3, '#3a7a3a');
            eyes(S, 12, 18, 16);
            S.set(15, 21, '#fff'); S.set(17, 21, '#fff');
        },
        sprite(S) {
            S.ell(16, 21, 8, 8.5, '#c98850');
            S.ell(16, 13, 10, 5.5, '#7a4a2a', (x, y) => y < 15);
            for (let x = 8; x < 25; x += 3) for (let y = 9; y < 15; y += 2) S.set(x + (y % 4 ? 1 : 0), y, '#9a6a3a');
            S.rect(15, 5, 2, 4, '#5a3a2a');
            S.ell(21, 6, 3, 1.5, '#6fae4c');
            eyes(S, 12, 18, 18);
            S.rect(15, 24, 2, 1, '#8a3a3a');
            S.rect(6, 21, 2, 4, '#c98850'); S.rect(24, 21, 2, 4, '#c98850');
        },
        crab(S) {
            for (const x of [7, 10, 22, 25]) S.line(x, 24, x + (x < 16 ? -3 : 3), 29, '#d8604a');
            S.ell(5, 16, 4.5, 3.5, '#f07a5a'); S.ell(27, 16, 4.5, 3.5, '#f07a5a');
            S.clear(2, 14); S.clear(3, 14); S.clear(29, 14); S.clear(30, 14);
            S.ell(16, 22, 11, 7, '#f07a5a');
            S.ell(16, 17, 8, 3.5, '#6fae4c', (x, y) => y < 18);
            for (const [x, y] of [[10, 14], [14, 13], [19, 13], [22, 15], [12, 16]]) S.ell(x, y, 1.8, 1.8, '#5a9a4a');
            S.set(17, 12, '#ff9ab0'); S.set(11, 13, '#ffe27a');
            S.rect(11, 15, 1, 4, '#d8604a'); S.rect(20, 15, 1, 4, '#d8604a');
            eyes(S, 11, 19, 19);
            S.rect(15, 25, 2, 1, '#8a3a3a');
        },
        mimic(S) {
            S.poly([[5, 12], [27, 12], [24, 27], [8, 27]], '#ffffff');
            S.rect(5, 16, 22, 3, '#6a9ae0');
            for (let x = 7; x < 26; x += 4) S.set(x, 17, '#ffffff');
            S.ell(28, 19, 3.5, 4, '#ffffff'); S.ell(28, 19, 1.6, 2, null); S.clear(28, 19); S.clear(28, 18); S.clear(28, 20);
            S.ell(16, 12, 11, 2.5, '#e8607a');
            S.rect(10, 11, 2, 2, '#ffffff'); S.rect(20, 11, 2, 2, '#ffffff');
            S.poly([[6, 9], [26, 4], [27, 7], [7, 11]], '#ffffff');
            S.ell(17, 5.5, 2, 1.4, '#6a9ae0');
            eyes(S, 12, 18, 20);
            S.rect(3, 28, 26, 2, '#e8e0f0');
        },
        ghost(S) {
            S.ell(16, 14, 10, 10, '#eef0ff');
            S.rect(6, 14, 20, 12, '#eef0ff');
            for (let x = 6; x < 26; x += 5) S.ell(x + 2.5, 26, 2.5, 2.5, '#eef0ff');
            S.poly([[10, 6], [22, 6], [27, 1], [24, 9]], '#7a9ae0');
            S.ell(27, 2, 1.8, 1.8, '#ffffff');
            eyes(S, 11, 19, 13, true);
            S.ell(16, 19, 1.6, 1.4, '#7a5a8a');
        },
        bunny(S) {
            S.ell(11, 7, 2.4, 6, '#d8d0e8'); S.ell(21, 7, 2.4, 6, '#d8d0e8');
            S.ell(11, 7, 1, 4, '#f4b0c8'); S.ell(21, 7, 1, 4, '#f4b0c8');
            for (let k = 0; k < 14; k++) { const t = (k / 14) * Math.PI * 2; S.ell(16 + Math.cos(t) * 9, 20 + Math.sin(t) * 8, 2.6, 2.6, '#d8d0e8'); }
            S.ell(16, 20, 9, 8, '#e8e0f0');
            eyes(S, 12, 18, 18);
            S.set(16, 22, '#f49aa8');
            S.set(9, 25, '#b8b0c8'); S.set(23, 14, '#b8b0c8');
        },
        moth(S) {
            S.ell(8, 14, 7, 8, '#f0a860'); S.ell(24, 14, 7, 8, '#f0a860');
            S.ell(9, 24, 5, 4.5, '#e8905a'); S.ell(23, 24, 5, 4.5, '#e8905a');
            S.ell(7, 13, 2.6, 2.6, '#fff3c0'); S.ell(25, 13, 2.6, 2.6, '#fff3c0');
            S.ell(16, 18, 4.5, 9, '#fff3d6');
            S.ell(16, 25, 3, 3, '#ffe27a');
            S.line(14, 9, 11, 3, INK); S.line(18, 9, 21, 3, INK); S.set(10, 2, '#ffe27a'); S.set(22, 2, '#ffe27a');
            eyes(S, 13, 17, 13);
        },
    };
    const monCache = {};
    function monster(id, sil = false) {
        const k = id + (sil ? ':s' : '');
        if (!monCache[k]) {
            const S = new Spr(32, 32);
            MON[id](S);
            S.shadeEdges(0.85, 1.06).outline(INK);
            if (sil) S.silhouette('#8f7d6b');
            monCache[k] = S.canvas();
        }
        return monCache[k];
    }

    // ---------------------------------------------------------------- outdoor tiles (16 x 16)
    const THEME = {
        forest: { g: ['#86c96e', '#7cbf66', '#92d27a'], alt: '#d9b97a', deco: 'flowers', tall: 'tree', low: 'bush', water: '#6ac0e8', edge: 'tree' },
        beach: { g: ['#f6e0a8', '#f2d89c', '#fae8b8'], alt: '#e6c88a', deco: 'shells', tall: 'palm', low: 'rock', water: '#5ac0e0', edge: 'rock' },
        castle: { g: ['#c8bcae', '#beb2a4', '#d2c6b8'], alt: '#c9504a', deco: 'ivyfloor', tall: 'pillar', low: 'hedge', water: '#7ac8e8', edge: 'ivywall' },
    };
    function groundSpr(T, x0, y0) {
        const S = new Spr(16, 16);
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
            const n = nz(x + x0 * 16, y + y0 * 16, 3);
            S.set(x, y, n < 0.08 ? shade(T.g[0], 0.9) : n > 0.94 ? shade(T.g[0], 1.08) : T.g[0]);
        }
        return S;
    }
    function tileSpr(zone, kind, v = 0, frame = 0) {
        const T = THEME[zone];
        const S = groundSpr(T, v, kind);
        const grassTuft = (x, y) => { S.set(x, y, shade(T.g[0], 0.8)); S.set(x + 1, y - 1, shade(T.g[0], 0.8)); S.set(x + 2, y, shade(T.g[0], 0.8)); };
        if (zone === 'forest' && kind === 0) { if (v % 3 === 0) grassTuft(3, 5); if (v % 4 === 1) grassTuft(10, 11); }
        if (kind === 1) {
            if (zone === 'castle') { S.rect(0, 0, 16, 16, '#c9504a'); S.rect(0, 0, 16, 1, '#e8c06a'); S.rect(0, 15, 16, 1, '#e8c06a'); for (let x = 2; x < 16; x += 4) S.set(x, 8, '#e8c06a'); }
            else for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) S.set(x, y, nz(x, y, v + 7) < 0.1 ? shade(T.alt, 0.9) : T.alt);
        }
        if (zone === 'castle' && kind !== 1) { for (let x = 0; x < 16; x++) { S.set(x, 7, shade(T.g[0], 0.88)); S.set(x, 15, shade(T.g[0], 0.88)); } S.rect(v % 2 ? 7 : 3, 0, 1, 7, shade(T.g[0], 0.88)); S.rect(v % 2 ? 11 : 13, 8, 1, 7, shade(T.g[0], 0.88)); }
        const D = new Spr(16, 16);
        if (kind === 2) {
            if (T.deco === 'flowers') { for (const [x, y, c] of [[4, 5, '#ff9ab0'], [11, 4, '#ffe27a'], [7, 11, '#ffffff'], [12, 12, '#b79be8']]) { D.ell(x, y, 1.6, 1.6, c); D.set(x, y, '#ffcf5a'); } }
            else if (T.deco === 'shells') { D.ell(5, 6, 2, 1.6, '#ffd0b8'); D.ell(11, 11, 1.6, 1.4, '#ffffff'); D.set(12, 4, '#ff9a6a'); D.set(4, 12, '#e8b8a8'); }
            else { D.line(0, 12, 6, 15, '#5f9a5a'); D.ell(3, 13, 1.5, 1, '#6fae4c'); D.ell(13, 3, 1.6, 1.2, '#ffe27a'); }
        }
        if (kind === 3 || (kind === 6 && T.edge === 'tree')) {
            const what = kind === 6 ? T.edge : T.tall;
            if (what === 'tree') { D.rect(6, 10, 4, 6, '#8a5a34'); D.ell(8, 7, 7.4, 6.6, '#4f9a4a'); D.ell(6, 5, 3, 2.4, '#6fbf5a'); D.set(10, 8, '#ff6a6a'); if (v % 2) D.set(4, 9, '#ff6a6a'); }
            else if (what === 'palm') { D.line(8, 15, 9, 6, '#a8744a'); D.line(9, 15, 10, 6, '#a8744a'); for (const [x, y] of [[2, 6], [15, 5], [4, 2], [13, 1]]) D.line(9, 5, x, y, '#4f9a4a'); D.ell(9, 6, 1.4, 1.4, '#7a5a3a'); }
            else if (what === 'pillar') { D.rect(4, 2, 8, 13, '#e8e0d4'); D.rect(3, 1, 10, 2, '#f4ecd8'); D.rect(3, 14, 10, 2, '#f4ecd8'); D.rect(6, 3, 1, 11, '#c8c0b4'); D.ell(10, 5, 2.4, 2, '#5f9a5a'); D.set(10, 9, '#5f9a5a'); }
            D.shadeEdges(0.82, 1.08).outline(INK);
        }
        if (kind === 4 || kind === 6) {
            const what = kind === 6 ? T.edge : T.low;
            if (what === 'bush') { D.ell(8, 9, 7, 5.6, '#5fa84f'); D.ell(5, 7, 2.6, 2, '#7cc46a'); D.set(10, 8, '#ffe27a'); D.set(6, 11, '#ff9ab0'); }
            else if (what === 'rock') { D.poly([[2, 14], [3, 7], [7, 3], [12, 4], [14, 9], [14, 14]], '#b8b0a8'); D.ell(6, 7, 1.6, 1.2, '#d8d0c8'); D.set(11, 11, '#6fae4c'); }
            else if (what === 'hedge') { D.rect(1, 3, 14, 12, '#5f9a5a'); for (let y = 3; y < 15; y += 3) for (let x = 2; x < 15; x += 3) D.set(x + (y % 2), y, '#7cc46a'); D.set(5, 6, '#ffb3c7'); D.set(11, 10, '#ffb3c7'); }
            else if (what === 'ivywall') { D.rect(0, 0, 16, 16, '#b8aca0'); for (let y = 0; y < 16; y += 4) { D.rect(0, y, 16, 1, '#9a8e84'); D.rect((y / 4) % 2 ? 4 : 10, y, 1, 4, '#9a8e84'); } D.ell(5, 9, 4, 6, '#5f9a5a', (x, y) => nz(x, y, v) < 0.7); D.set(4, 6, '#ffb3c7'); }
            if (kind === 4 || T.edge !== 'tree') D.shadeEdges(0.82, 1.08).outline(INK);
        }
        if (kind === 5) {
            for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
                const w = Math.sin((x + frame * 4) * 0.8 + y * 0.5) > 0.86;
                S.set(x, y, w ? '#e8fbff' : nz(x, y, frame) < 0.05 ? shade(T.water, 1.1) : T.water);
            }
        }
        if (kind === 7) {
            for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) S.set(x, y, zone === 'castle' ? '#c9504a' : T.alt);
            D.rect(7, 6, 2, 10, '#8a5a34');
            D.poly([[2, 2], [12, 2], [15, 5], [12, 8], [2, 8]], '#e8c48a');
            D.line(4, 5, 10, 5, '#8a5a34'); D.set(9, 4, '#8a5a34'); D.set(9, 6, '#8a5a34');
            D.outline(INK);
        }
        S.draw(D);
        return S;
    }
    const tileCache = {};
    function tile(zone, kind, v = 0, frame = 0) {
        const k = zone + kind + ':' + (v % 4) + ':' + frame;
        return tileCache[k] || (tileCache[k] = tileSpr(zone, kind, v % 4, frame).canvas());
    }
    // objects on outdoor maps
    function sparkleSpr(f) {
        const S = new Spr(16, 16), c = ['#fff8c0', '#ffe27a', '#ffffff'][f % 3];
        const r = 3 + (f % 2);
        S.line(8, 8 - r - 1, 8, 8 + r + 1, c); S.line(8 - r - 1, 8, 8 + r + 1, 8, c);
        S.ell(8, 8, 1.6, 1.6, '#ffffff');
        S.set(3, 3, f % 2 ? c : null); S.set(12, 12, f % 2 ? null : c); S.set(13, 4, c);
        return S;
    }
    function chestSpr(open = false) {
        const S = new Spr(16, 16);
        S.rect(2, 7, 12, 7, '#b0703a'); S.rect(2, 9, 12, 1, '#7a4a2a');
        if (open) { S.rect(2, 3, 12, 3, '#8a5a34'); S.rect(4, 6, 8, 2, '#ffe27a'); }
        else { S.ell(8, 7, 6, 3.4, '#c8844a', (x, y) => y < 8); S.rect(2, 6, 12, 1, '#f2c46b'); }
        S.rect(7, 8, 2, 3, '#f2c46b'); S.set(7, 9, INK);
        return S.shadeEdges(0.85, 1.08).outline(INK);
    }
    function eventSpr(kind) {
        const S = new Spr(16, 16);
        if (kind === 'picnic') { S.poly([[1, 12], [15, 12], [13, 15], [3, 15]], '#f4ecd8'); S.rect(4, 7, 8, 6, '#c9944a'); S.line(5, 7, 8, 3, '#8a5a34'); S.line(8, 3, 11, 7, '#8a5a34'); S.rect(4, 9, 8, 1, '#e8506a'); }
        else if (kind === 'frog') { S.ell(8, 11, 5, 3.6, '#6fbf5a'); S.ell(5, 7, 1.8, 1.8, '#6fbf5a'); S.ell(11, 7, 1.8, 1.8, '#6fbf5a'); S.set(5, 7, EYE); S.set(11, 7, EYE); S.rect(5, 3, 6, 3, '#4a3a6a'); S.rect(4, 5, 8, 1, '#4a3a6a'); S.rect(7, 12, 2, 1, '#b0505a'); }
        else if (kind === 'fairy') { for (let k = 0; k < 6; k++) { const t = (k / 6) * Math.PI * 2; const x = 8 + Math.cos(t) * 5.5, y = 9 + Math.sin(t) * 4; S.rect(x - 1, y, 2, 2, '#f4ecd8'); S.ell(x, y, 1.6, 1, '#e8505a'); } S.set(8, 6, '#ffe27a'); S.set(7, 8, '#ffffff'); }
        else if (kind === 'well') { S.rect(3, 8, 10, 7, '#b8b0a8'); S.rect(4, 9, 8, 2, '#4a6a9a'); S.rect(3, 3, 1, 6, '#8a5a34'); S.rect(12, 3, 1, 6, '#8a5a34'); S.poly([[1, 4], [8, 0], [15, 4]], '#c9504a'); }
        else { S.ell(8, 11, 5.5, 3.5, '#f0a050'); S.ell(4, 9, 3, 2.6, '#f0a050'); S.poly([[2, 8], [2, 5], [4, 7]], '#f0a050'); S.poly([[5, 7], [6, 5], [7, 8]], '#f0a050'); S.rect(3, 9, 2, 1, EYE); S.line(13, 12, 15, 9, '#f0a050'); S.set(9, 10, '#fff3d6'); }
        return S.shadeEdges(0.85, 1.08).outline(INK);
    }
    const objCache = {};
    function obj(kind, f = 0) {
        const k = kind + ':' + f;
        if (objCache[k]) return objCache[k];
        let S;
        if (kind === 'sparkle') S = sparkleSpr(f);
        else if (kind === 'chest') S = chestSpr(false);
        else if (kind === 'chestOpen') S = chestSpr(true);
        else S = eventSpr(kind);
        return (objCache[k] = S.canvas());
    }

    // ---------------------------------------------------------------- dungeon textures (32 x 32, ABGR words)
    function wallSpr(secret = false) {
        const S = new Spr(32, 32);
        for (let y = 0; y < 32; y++) {
            const row = Math.floor(y / 8), off = row % 2 ? 8 : 0;
            for (let x = 0; x < 32; x++) {
                const mortar = y % 8 === 7 || (x + off) % 16 === 15;
                const n = nz(Math.floor((x + off) / 16), row, 5);
                const base = n < 0.33 ? '#c9a888' : n < 0.66 ? '#bf9c7e' : '#d2b292';
                S.set(x, y, mortar ? '#8a6a5e' : nz(x, y, 9) < 0.07 ? shade(base, 0.9) : base);
            }
        }
        // moss and little flowers
        for (let x = 0; x < 32; x++) { const h = Math.floor(nz(x, 1, 11) * 5); for (let y = 31; y > 31 - h; y--) S.set(x, y, y === 31 - h + 1 ? '#7cc46a' : '#5fa84f'); }
        S.set(6, 27, '#ff9ab0'); S.set(22, 28, '#ffe27a'); S.set(14, 29, '#ffffff');
        S.set(25, 10, '#a8e0ff'); S.set(9, 18, '#a8e0ff');
        if (secret) { S.line(12, 3, 16, 11, '#6a4a4a'); S.line(16, 11, 13, 19, '#6a4a4a'); S.line(13, 19, 18, 26, '#6a4a4a'); S.set(17, 12, '#ffe27a'); }
        return S;
    }
    function floorSpr(kind) {
        const S = new Spr(32, 32);
        for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
            const edge = x % 16 === 0 || y % 16 === 0;
            const n = nz(Math.floor(x / 16), Math.floor(y / 16), 21);
            let c = kind === 'ceil' ? (n < 0.5 ? '#4a4068' : '#443a60') : (n < 0.5 ? '#8a7a8a' : '#7e6e80');
            if (edge) c = kind === 'ceil' ? '#3a3254' : '#665868';
            if (kind === 'ceil' && nz(x, y, 23) < 0.012) c = '#ffe9a8';
            if (kind === 'floor' && nz(x, y, 22) < 0.04) c = shade(c, 0.92);
            S.set(x, y, c);
        }
        if (kind === 'down') {
            for (let y = 4; y < 28; y++) for (let x = 4; x < 28; x++) {
                const step = Math.floor((y - 4) / 4);
                S.set(x, y, (y - 4) % 4 === 0 ? '#c8b8a8' : shade('#8a7a6a', 1 - step * 0.12));
            }
            for (let y = 4; y < 28; y++) { S.set(4, y, '#5a4a4a'); S.set(27, y, '#5a4a4a'); }
        }
        if (kind === 'up') {
            for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
                const d = Math.hypot(x - 15.5, y - 15.5);
                if (d < 12) S.set(x, y, d < 6 ? '#fff3c0' : nz(x, y, 2) < 0.5 ? '#ffe08a' : '#f8d070');
            }
        }
        return S;
    }
    function dunSprite(kind, f = 0) {
        const S = new Spr(32, 32);
        if (kind === 'chest') {
            S.rect(6, 20, 20, 10, '#b0703a'); S.rect(6, 23, 20, 1, '#7a4a2a');
            S.ell(16, 20, 10, 5, '#c8844a', (x, y) => y < 21); S.rect(6, 19, 20, 1, '#f2c46b');
            S.rect(14, 21, 4, 5, '#f2c46b'); S.set(15, 23, INK); S.set(16, 23, INK);
            S.shadeEdges(0.85, 1.08).outline(INK);
        } else if (kind === 'gather') {
            const c = ['#9fe8ff', '#c8f4ff', '#ffffff'][f % 3];
            S.poly([[10, 30], [9, 20], [12, 14], [14, 20], [13, 30]], '#8ad0f0');
            S.poly([[15, 30], [16, 16], [19, 9], [22, 16], [21, 30]], '#a8e0ff');
            S.poly([[22, 30], [23, 22], [26, 19], [27, 24], [25, 30]], '#8ad0f0');
            S.set(18, 13, c); S.set(11, 18, c); S.set(25, 22, c);
            S.set(6 + (f % 3) * 2, 8 + f, '#ffffff'); S.set(26 - f, 6 + (f % 2) * 3, '#fff8c0');
            S.outline(INK);
        }
        return S;
    }

    // ---------------------------------------------------------------- postcards from her digs (96 x 60)
    const PC = { w: 96, h: 60 };
    function postcardSpr(kind) {
        const S = new Spr(PC.w, PC.h), W = PC.w, H = PC.h;
        const sky = (cols, h = H) => { const n = cols.length; for (let y = 0; y < h; y++) S.rect(0, y, W, 1, cols[Math.min(n - 1, Math.floor((y / h) * n))]); };
        const stars = (n, h) => { for (let k = 0; k < n; k++) S.set(Math.floor(nz(k, 1, 9) * W), Math.floor(nz(k, 2, 9) * h), k % 3 ? '#fff8d0' : '#ffffff'); };
        if (kind === 'dunes') {
            sky(['#ffd9a0', '#ffc890', '#ffb880', '#f8a878'], 40);
            S.ell(70, 16, 7, 7, '#fff3c0');
            S.poly([[30, 40], [46, 14], [62, 40]], '#e8b060'); S.poly([[46, 14], [62, 40], [52, 40]], '#c88a48');
            S.poly([[54, 40], [64, 26], [74, 40]], '#e0a858'); S.poly([[64, 26], [74, 40], [69, 40]], '#b87a40');
            for (let x = 0; x < W; x++) { const y = 40 + Math.round(Math.sin(x * 0.09) * 3 + Math.sin(x * 0.23) * 1.5); S.rect(x, y, 1, H - y, x % 7 ? '#f2c478' : '#e8b468'); }
            S.rect(12, 30, 2, 14, '#8a5a34'); S.ell(13, 29, 6, 2.5, '#5fa04a'); S.ell(9, 31, 3, 1.5, '#5fa04a'); S.ell(17, 31, 3, 1.5, '#5fa04a');
            S.ell(84, 48, 4, 2, '#c8905a'); S.rect(81, 49, 1, 4, '#8a5a34'); S.rect(87, 49, 1, 4, '#8a5a34'); S.ell(89, 45, 1.6, 1.6, '#c8905a');
        } else if (kind === 'ruins') {
            sky(['#a8e0f8', '#c0ecff', '#d8f4ff'], 22);
            for (let y = 22; y < H; y++) S.rect(0, y, W, 1, y < 26 ? '#7fd0e8' : mixc('#4ab0d0', '#2a6a9a', (y - 22) / (H - 22)));
            for (const x of [18, 34, 62, 78]) { S.rect(x, 26, 6, 26, '#e8e0d0'); S.rect(x - 1, 25, 8, 2, '#f8f0e0'); for (let y = 28; y < 52; y += 4) S.set(x + 2, y, '#c8c0b0'); }
            S.rect(16, 52, 70, 3, '#d8d0c0'); S.rect(40, 30, 16, 2, '#f8f0e0');
            S.ell(10, 54, 4, 3, '#ff7d8a'); S.ell(88, 55, 3, 3, '#ffb070');
            for (const [x, y] of [[48, 40], [27, 44], [70, 36]]) { S.ell(x, y, 2.5, 1.5, '#ffd84a'); S.set(x + 3, y, '#ffd84a'); }
            for (let k = 0; k < 6; k++) S.set(20 + k * 12, 23 + (k % 2), '#ffffff');
        } else if (kind === 'stones') {
            sky(['#3a3a6a', '#5a4a8a', '#c87aa0', '#ffb890'], 38);
            stars(18, 20);
            S.ell(16, 12, 3, 3, '#fff8e0');
            for (let x = 0; x < W; x++) { const y = 38 + Math.round(Math.sin(x * 0.05) * 2); S.rect(x, y, 1, H - y, '#6a9a5a'); }
            for (let k = 0; k < 40; k++) { const x = Math.floor(nz(k, 3, 4) * W), y = 42 + Math.floor(nz(k, 4, 4) * 16); S.set(x, y, '#8aba6a'); S.set(x, y - 1, '#8aba6a'); }
            for (const [x, h] of [[26, 16], [38, 20], [52, 22], [66, 18], [78, 14]]) { S.rect(x, 40 - h, 6, h, '#a8a0b8'); S.rect(x, 40 - h, 2, h, '#c8c0d8'); }
            S.rect(36, 18, 24, 3, '#a8a0b8');
        } else if (kind === 'terraces') {
            sky(['#c8e8d8', '#e0f4e8', '#f4fbf0'], 30);
            for (let k = 0; k < 6; k++) { const y = 18 + k * 7, x0 = 30 - k * 6; S.rect(x0, y, W - x0 * 2 + 30, 7, k % 2 ? '#5aa86a' : '#6ab87a'); S.rect(x0, y, W - x0 * 2 + 30, 1, '#8ad08a'); }
            S.poly([[52, 6], [60, 12], [44, 12]], '#c8504a'); S.rect(46, 12, 12, 8, '#e8d8b0'); S.rect(50, 15, 4, 5, '#7a4a3a'); S.poly([[52, 2], [57, 6], [47, 6]], '#c8504a');
            for (let k = 0; k < 3; k++) S.rect(8 + k * 30, 10 + k * 3, 18, 2, '#ffffff');
            S.ell(86, 14, 5, 6, '#3a8a4a'); S.rect(85, 18, 2, 8, '#6a4a3a');
        } else if (kind === 'temple') {
            sky(['#141a3a', '#1e2a50', '#2a3a68'], H);
            stars(30, 30);
            S.ell(76, 13, 7, 7, '#f4f0d8'); S.ell(73, 11, 2, 2, '#e0dcc0');
            S.rect(0, 44, W, H - 44, '#2a3048');
            S.poly([[20, 20], [48, 8], [76, 20]], '#5a5a7a'); S.rect(24, 20, 48, 24, '#6a6a8a');
            for (const x of [28, 40, 52, 64]) S.rect(x, 22, 4, 22, '#8a8aa8');
            S.ell(48, 50, 9, 3, '#8a8aa8'); S.ell(48, 50, 6, 1.8, '#c8e0ff'); S.ell(48, 50, 2, 1, '#ffffff');
            for (let k = 0; k < 5; k++) S.set(44 + k * 2, 46 - k % 2, '#fff8c0');
        } else { // glacier
            sky(['#1a3050', '#2a5a6a', '#3a8a7a'], 30);
            for (let x = 0; x < W; x++) { const y = 6 + Math.round(Math.sin(x * 0.08) * 4); S.set(x, y, '#6aff9a'); S.set(x, y + 1, '#4ac0a0'); if (x % 3 === 0) S.set(x, y + 3, '#c87ad0'); }
            stars(14, 28);
            S.poly([[0, 60], [0, 30], [18, 20], [34, 32], [52, 18], [70, 30], [96, 22], [96, 60]], '#d8f0ff');
            S.poly([[18, 20], [34, 32], [28, 34]], '#a8d0f0'); S.poly([[52, 18], [70, 30], [62, 32]], '#a8d0f0');
            S.ell(48, 46, 12, 9, '#4a90c8', (x, y) => y < 52); S.ell(48, 47, 9, 7, '#7ac8f0', (x, y) => y < 52);
            S.rect(0, 52, W, 8, '#eaf6ff');
        }
        // a deckled white border and a stamp
        for (let x = 0; x < W; x++) { S.set(x, 0, '#fff8ec'); S.set(x, H - 1, '#fff8ec'); }
        for (let y = 0; y < H; y++) { S.set(0, y, '#fff8ec'); S.set(W - 1, y, '#fff8ec'); }
        S.rect(W - 16, 3, 13, 15, '#fff8ec'); S.rect(W - 14, 5, 9, 11, '#e88a6a'); S.ell(W - 9.5, 10.5, 2.6, 2.6, '#fff3c0'); S.set(W - 10, 10, '#e05a5a');
        return S;
    }
    const pcCache = {};
    function postcard(kind) { return pcCache[kind] || (pcCache[kind] = postcardSpr(kind).canvas()); }

    return {
        INK, Spr, shade, mixc, hexRgb, nz, postcard, PC,
        icon, chibi, chibiSpr, pet, monster, tile, obj, THEME, SKIN, HAIR, OUTFIT,
        wallTex: () => wallSpr(false).words(), secretTex: () => wallSpr(true).words(),
        floorTex: (k) => floorSpr(k).words(),
        dunSprite: (k, f) => dunSprite(k, f).words(),
    };
})();
