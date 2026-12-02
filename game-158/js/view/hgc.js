// The Hercules graphics view: the same screens as the text view (view/screens.js), drawn into a one-colour bitmap the way
// a program on a Hercules card would: 9 x 14 pixel text cells, pixel-drawn frames and rules, segmented meters, icons,
// and dithered pictures from one atlas (assets/hgc/atlas.png, see dev/hgc/build_atlas.py) in place of the ASCII art.
// Everything is drawn anti-aliased into the canvas and then reduced to exactly two colours, so the result is 1-bit:
// text is crisp, grey becomes a checkerboard dither (that is how "dim" text looks), and the picture glows in the phosphor.
//
// It only draws what screens.js tells it to. A line may carry tokens (see ascii.js `tok`): bar, icon, logo, spr.

import { CELL_W as CW, CELL_H as CH, ICONS } from './hgcdata.js';
import { blockText } from './ascii.js';

// DotGothic16 is a true bitmap font: at 16px every stroke is exactly one pixel, glyphs are 8 wide and capitals 12 tall, so they sit in a 9 x 14 cell crisply
const FONT = '16px DotGothic16, VT323, monospace';
const BOLD = new Set();      // no faked bold: striking a bitmap font twice fills the 1px gap and merges the letters
const hex = (s) => { s = String(s).trim().replace('#', ''); if (s.length === 3) s = [...s].map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) || 0); };

/** A line's text split into cells { c, a } and tokens { col, kind, arg, cols, rows }. */
export function parseLine(str) {
    const cells = [], toks = [], stack = [];
    let attr = '';
    for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (ch === '\u0001') { stack.push(attr); attr = str[++i]; continue; }       // tags nest: the inner colour wins, then the outer returns
        if (ch === '\u0002') { attr = stack.length ? stack.pop() : ''; continue; }
        if (ch === '\u0003') {
            const j = str.indexOf('\u0004', i);
            const [kind, arg, cols, rows] = str.slice(i + 1, j).split('|');
            toks.push({ col: cells.length, kind, arg, cols: +cols, rows: +rows });
            i = j; continue;
        }
        cells.push({ c: ch, a: attr });
    }
    return { cells, toks };
}

export class HGC {
    constructor(canvas, base = 'assets/hgc/') {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d', { willReadFrequently: true });
        this.dim = document.createElement('canvas');                      // a second layer for half-lit things: they are dithered, text is not
        this.dctx = this.dim.getContext('2d', { willReadFrequently: true });
        this.ghost = document.createElement('canvas');                    // and a third for ghosts (defeated foes): half as bright again
        this.gctx = this.ghost.getContext('2d', { willReadFrequently: true });
        this.atlas = null; this.pos = null; this.ready = false; this.dirty = true;
        this.fg = [61, 255, 114]; this.bg = [2, 11, 4];
        this.segRects = []; this.rowRects = []; this.ys = [];
        this.icons = {};
        this.stats = { lit: 0, w: 0, h: 0 };
        fetch(base + 'atlas.json').then((r) => r.json()).then((j) => { this.pos = j; this._maybeReady(); }).catch(() => {});
        const img = new Image();
        img.onload = () => { this.atlas = img; this._maybeReady(); };
        img.src = base + 'atlas.png';
        document.fonts?.load(FONT, 'AaBb').then(() => { this.dirty = true; }).catch(() => {});
    }
    _maybeReady() { if (this.atlas && this.pos) { this.ready = true; this.dirty = true; } }
    setColors(fg, bg) { this.fg = hex(fg); this.bg = hex(bg); this.dirty = true; }

    static lineHeight(o, coarse) {
        if (o.tall) return coarse ? 44 : 30;
        if ((o.sel != null || o.act) && coarse) return 22;
        return CH;
    }

    // ------------------------------------------------------------------ draw
    /** lines: strings or { t, sel, act, tall, parts }. opts: { W, sel, header, coarse }. Returns { w, h }. */
    draw(lines, { W, sel, header = false, coarse = false }) {
        const heights = lines.map((l) => HGC.lineHeight(typeof l === 'string' ? {} : l, coarse));
        const ys = []; let acc = 0;
        for (const h of heights) { ys.push(acc); acc += h; }
        const w = W * CW, h = Math.max(348, acc);
        if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
        if (this.dim.width !== w || this.dim.height !== h) { this.dim.width = w; this.dim.height = h; this.ghost.width = w; this.ghost.height = h; }
        this.gctx.setTransform(1, 0, 0, 1, 0, 0); this.gctx.fillStyle = '#000'; this.gctx.fillRect(0, 0, w, h); this.gctx.imageSmoothingEnabled = false;
        this.dctx.setTransform(1, 0, 0, 1, 0, 0); this.dctx.fillStyle = '#000'; this.dctx.fillRect(0, 0, w, h);
        this.dctx.font = FONT; this.dctx.textBaseline = 'alphabetic'; this.dctx.imageSmoothingEnabled = false;
        const ctx = this.ctx;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
        ctx.font = FONT; ctx.textBaseline = 'alphabetic';
        this.segRects = []; this.rowRects = []; this.ys = ys;
        lines.forEach((l, i) => this._line(l, i, ys[i], heights[i], { W, sel, header, coarse }));
        this._threshold(w, h);
        this.dirty = false;
        return { w, h };
    }

    _fillText(txt, x, y, color, bold, dim = false) {
        const ctx = dim ? this.dctx : this.ctx;
        ctx.fillStyle = dim ? '#fff' : color;
        ctx.fillText(txt, x, y);
        if (bold) ctx.fillText(txt, x + 1, y);
    }

    _line(l, i, top, h, o) {
        const ctx = this.ctx, obj = typeof l === 'string' ? { t: l } : l;
        const { cells, toks } = parseLine(obj.parts ? obj.parts.map((p) => p.t).join('') : obj.t);
        const plain = cells.map((c) => c.c).join(''), width = o.W * CW;
        const base = top + Math.floor((h - CH) / 2), tb = base + 13;      // the text cell and its baseline (DotGothic16 at 16px: 8px glyphs, 12px capitals, 1px descenders)
        const isTitle = o.header && i === 0;
        if (o.header && i === 1) return;
        // rules
        if (/^=+$/.test(plain.trim()) && plain.trim().length > 4) { ctx.fillStyle = '#fff'; ctx.fillRect(0, base + 5, width, 1); ctx.fillRect(0, base + 8, width, 1); return; }
        if (/^-+$/.test(plain.trim()) && plain.trim().length > 4) { ctx.fillStyle = '#fff'; for (let x = 0; x < width; x += 2) ctx.fillRect(x, base + 7, 1, 1); return; }
        // pixel frames in place of the +--+ and | | boxes
        const frame = /^\+-.*-\+$|^\+-+\+$/.test(plain), side = !frame && /^\| .* \|$/.test(plain) && plain.length >= 6;
        if (frame) {
            const x0 = 4, x1 = plain.length * CW - 5, m = /^\+-\[ (.*) \]-*\+$/.exec(plain);
            ctx.fillStyle = '#fff';
            const ty = base + 7;
            if (m) {
                const tx0 = 2 * CW, tx1 = tx0 + (m[1].length + 4) * CW;
                ctx.fillRect(x0, ty, tx0 - x0 - 2, 1); ctx.fillRect(tx1 + 2, ty, x1 - tx1 - 1, 1);
                this._fillText(`[ ${m[1]} ]`.split('').join(''), tx0, tb, '#fff', true);
            } else ctx.fillRect(x0, ty, x1 - x0 + 1, 1);
            const down = !m && !/^\+-+\+$/.test(plain) ? false : null;
            void down;
            const isBottom = /^\+-+\+$/.test(plain);
            if (isBottom) { ctx.fillRect(x0, base, 1, 8); ctx.fillRect(x1, base, 1, 8); } else { ctx.fillRect(x0, ty, 1, h - 7 - (base - top)); ctx.fillRect(x1, ty, 1, h - 7 - (base - top)); }
            return;
        }
        if (side) {
            ctx.fillStyle = '#fff'; ctx.fillRect(4, top, 1, h); ctx.fillRect(plain.length * CW - 5, top, 1, h);
            cells[0] = { c: ' ', a: '' }; cells[cells.length - 1] = { c: ' ', a: '' };
        }
        const on = obj.sel != null && obj.sel === o.sel;
        const inv = on || isTitle;
        if (inv) { ctx.fillStyle = '#fff'; ctx.fillRect(0, top, width, h); }
        // text, one cell at a time so everything sits on the 9-pixel grid whatever the font does
        let col = 0;
        const parts = obj.parts, partAt = [];
        if (parts) { let c0 = 0; for (const p of parts) { const n = parseLine(p.t).cells.length; partAt.push({ c0, n, act: p.act }); c0 += n; } }
        for (const c of cells) {
            if (c.c !== ' ') {
                const dim = c.a === 'd', alert = c.a === 'r', x = col * CW;
                if (alert && !inv) { ctx.fillStyle = '#fff'; ctx.fillRect(x, base, CW, CH); }
                const color = inv || alert ? '#000' : '#fff', halfLit = dim && !inv && !alert;
                this._fillText(c.c, x, tb, color, BOLD.has(c.a), halfLit);
                if (c.a === 'm') { ctx.fillStyle = color; ctx.fillRect(x, base + 13, CW, 1); }
            }
            col++;
        }
        // segment buttons ([ - ] and [ + ]): a drawn box, and a rectangle to tap
        for (const p of partAt) {
            if (!p.act) continue;
            const bh = Math.min(h - 4, 26), y0 = top + Math.floor((h - bh) / 2), x0 = p.c0 * CW + 1, bw = p.n * CW - 2;
            ctx.fillStyle = inv ? '#000' : '#fff';
            ctx.fillRect(x0, y0, bw, 1); ctx.fillRect(x0, y0 + bh - 1, bw, 1); ctx.fillRect(x0, y0, 1, bh); ctx.fillRect(x0 + bw - 1, y0, 1, bh);
            this.segRects.push({ x: x0, y: y0, w: bw, h: bh, act: p.act });
        }
        if (obj.sel != null || obj.act) this.rowRects.push({ x: 0, y: top, w: width, h, sel: obj.sel, act: obj.act });
        for (const t of toks) this._token(t, top, base, h, inv);
    }

    // ------------------------------------------------------------------ tokens
    _token(t, top, base, h, inv) {
        const ctx = this.ctx, x = t.col * CW;
        if (t.kind === 'bar') {
            const frac = Math.max(0, Math.min(1, +t.arg)), w = t.cols * CW - 2, y0 = base + 3, bh = 8;
            ctx.fillStyle = inv ? '#000' : '#fff';
            ctx.fillRect(x + 1, y0, w, 1); ctx.fillRect(x + 1, y0 + bh - 1, w, 1); ctx.fillRect(x + 1, y0, 1, bh); ctx.fillRect(x + w, y0, 1, bh);
            const inner = w - 5, n = Math.round((inner / 4) * frac);          // a segmented meter: 3 px blocks, 1 px gaps
            for (let k = 0; k < n; k++) ctx.fillRect(x + 3 + k * 4, y0 + 2, 3, bh - 4);
        } else if (t.kind === 'icon') {
            const ic = this._icon(t.arg, inv);
            if (ic) ctx.drawImage(ic, x, base);
        } else if (t.kind === 'logo') this._logo(x, top, t.cols * CW, t.rows * CH);
        else if (t.kind === 'spr') {
            const dim = t.arg.endsWith('!dim'), p = this.pos?.[dim ? t.arg.slice(0, -4) : t.arg];
            if (this.ready && p) {
                (dim ? this.gctx : ctx).drawImage(this.atlas, p[0], p[1], p[2], p[3], x, top, t.cols * CW, t.rows * CH);      // a ghost is half-lit: a checkerboard
            }
            else { ctx.fillStyle = '#fff'; ctx.fillRect(x, top, t.cols * CW, 1); ctx.fillRect(x, top + t.rows * CH - 1, t.cols * CW, 1); }
        }
    }
    _icon(name, inv) {
        const key = name + (inv ? '!' : '');
        if (this.icons[key]) return this.icons[key];
        const art = ICONS[name];
        if (!art) return null;
        const c = document.createElement('canvas'); c.width = CW; c.height = CH;
        const g = c.getContext('2d'); g.fillStyle = inv ? '#000' : '#fff';
        art.forEach((row, y) => { for (let x = 0; x < CW; x++) if (row[x] === '#') g.fillRect(x, y, 1, 1); });
        return (this.icons[key] = c);
    }
    _logo(x, top, w, h) {
        const ctx = this.ctx, rows = blockText('CRYPTDOOR'), pw = rows[0].length;
        const k = Math.max(1, Math.min(Math.floor(w / (pw + 3)), Math.floor(h / 7)));
        const ox = x + Math.floor((w - pw * k) / 2), oy = top + Math.floor((h - 5 * k) / 2);
        const sh = Math.max(1, Math.round(k / 3));
        for (const [dx, dy, color] of [[sh, sh, '#808080'], [0, 0, '#fff']]) {      // a dithered shadow, then the letters
            ctx.fillStyle = color;
            rows.forEach((r, cy) => { for (let cx = 0; cx < r.length; cx++) if (r[cx] === '#') ctx.fillRect(ox + cx * k + dx, oy + cy * k + dy, k - (k > 3 ? 1 : 0), k - (k > 3 ? 1 : 0)); });
        }
    }

    // ------------------------------------------------------------------ 1-bit
    _threshold(w, h) {
        const img = this.ctx.getImageData(0, 0, w, h), d = img.data, dd = this.dctx.getImageData(0, 0, w, h).data, gg = this.gctx.getImageData(0, 0, w, h).data;
        const [fr, fg, fb] = this.fg, [br, bgc, bb] = this.bg;
        let lit = 0;
        for (let y = 0, i = 0; y < h; y++) {
            for (let x = 0; x < w; x++, i += 4) {
                // three layers, each strictly on or off: lit; dim text (three pixels in four, so 1px strokes survive); ghosts (a checkerboard)
                const on = d[i] >= 128 || (dd[i] >= 128 && ((x + y) & 3) !== 0) || (gg[i] >= 128 && ((x + y) & 1) === 0);
                if (on) { d[i] = fr; d[i + 1] = fg; d[i + 2] = fb; lit++; } else { d[i] = br; d[i + 1] = bgc; d[i + 2] = bb; }
                d[i + 3] = 255;
            }
        }
        this.ctx.putImageData(img, 0, 0);
        this.stats = { lit, w, h };
    }

    // ------------------------------------------------------------------ taps
    /** Client coordinates to { row: { sel, act } | null, seg: act | null }. */
    hit(clientX, clientY) {
        const r = this.canvas.getBoundingClientRect();
        if (!r.width) return { row: null, seg: null };
        const x = (clientX - r.left) * (this.canvas.width / r.width), y = (clientY - r.top) * (this.canvas.height / r.height);
        const seg = this.segRects.find((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h);
        const row = this.rowRects.find((q) => y >= q.y && y < q.y + q.h);
        return { row: row ? { sel: row.sel != null ? String(row.sel) : undefined, act: row.act } : null, seg: seg ? seg.act : null };
    }
    /** Logical y of a line (to scroll a selected row into view). */
    yOf(i) { return this.ys[i] ?? 0; }
}
