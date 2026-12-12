// StoryCrafter — the Sticker Studio: a free-play scrapbook page on a canvas. Pick a backdrop you have unlocked, put
// any sticker you have found anywhere, drag it, size it, turn it, flip it, stack it, then save the page as a PNG or
// print it. The pages themselves are plain data in ../sim/studio.js; this file draws them and turns pointer,
// wheel and key presses into changes.
//
// Mouse: drag a sticker to move it; the round corner handle sizes it, the handle above turns it, × peels it off.
//   The wheel over the picked sticker sizes it (Shift: turns it); elsewhere, or with Ctrl, it zooms the page.
// Touch: drag to move; two fingers on the page size and turn the picked sticker together (or zoom the page).
// Keys: arrows move (Shift: further), [ ] turn, + − size, F flip, D copy, Page Up / Down restack, Delete peel,
//   Ctrl+Z / Ctrl+Shift+Z undo and redo, Esc lets go (then closes).

import * as SD from '../sim/studio.js';
import { PAGE_W, PAGE_H } from '../sim/studio.js';
import { BY_ID } from '../sim/data/elements.js';
import { BOOK_BY_ID } from '../sim/data/books.js';
import { loadImg, elSrc } from '../view/stage.js';
import { toast } from './screens.js';

const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const MAX_ZOOM = 4;
const KINDS = ['all', 'person', 'beast', 'thing', 'place', 'magic'];

/** A painted round badge, for a sticker whose picture won't load. */
function badgeCanvas(id) {
    const E = BY_ID[id], c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = BOOK_BY_ID[E?.book]?.colour || '#a8303a';
    x.strokeStyle = '#fff'; x.lineWidth = 12;
    x.beginPath(); x.arc(128, 128, 112, 0, TAU); x.fill(); x.stroke();
    x.fillStyle = '#fff8e8'; x.font = '27px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const words = (E?.name || id).split(' '), lines = [];
    for (const w of words) { if (lines.length && (lines[lines.length - 1] + ' ' + w).length <= 10) lines[lines.length - 1] += ' ' + w; else lines.push(w); }
    lines.slice(0, 4).forEach((l, i, a) => x.fillText(l, 128, 128 + (i - (a.length - 1) / 2) * 30));
    return c;
}

/** A tiny seeded generator, so paper speckles and stars sit in the same place every time (and in the PNG). */
function seeded(n) { let s = n >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** The plain papers, drawn straight onto the page. */
function drawPaper(x, bg) {
    const W = PAGE_W, H = PAGE_H, rnd = seeded(bg.length * 977 + 13);
    const lin = (stops, y0 = 0, y1 = H) => { const g = x.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
    const blob = (cx, cy, rx, ry, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.fill(); };
    switch (bg) {
        case 'paper:sky':
            x.fillStyle = lin([[0, '#7fb9e6'], [1, '#e9f5fc']]); x.fillRect(0, 0, W, H);
            for (const [cx, cy, k] of [[260, 200, 1], [1180, 140, 1.3], [820, 330, 0.8], [1420, 420, 0.7]]) {
                for (let i = 0; i < 5; i++) blob(cx + (i - 2) * 60 * k, cy + Math.sin(i * 2) * 14 * k, 90 * k, 46 * k, 'rgba(255,255,255,.75)');
            }
            break;
        case 'paper:meadow':
            x.fillStyle = lin([[0, '#a9d4ef'], [0.55, '#f3f0dc']]); x.fillRect(0, 0, W, H);
            blob(380, 980, 900, 360, '#8fb85f'); blob(1300, 1010, 820, 330, '#7aa64e'); blob(800, 1120, 1100, 360, '#6c9a45');
            for (let i = 0; i < 90; i++) blob(rnd() * W, 760 + rnd() * 240, 5, 5, ['#f4d35e', '#fff', '#e98aa0'][i % 3]);
            break;
        case 'paper:sea':
            x.fillStyle = lin([[0, '#bfe3ef'], [1, '#fdf7e6']], 0, H * 0.42); x.fillRect(0, 0, W, H * 0.42);
            x.fillStyle = lin([[0, '#3d9fb0'], [1, '#155a6e']], H * 0.42, H); x.fillRect(0, H * 0.42, W, H * 0.58);
            x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 4;
            for (let i = 0; i < 40; i++) { const cx = rnd() * W, cy = H * 0.45 + rnd() * H * 0.53; x.beginPath(); x.arc(cx, cy, 18, 1.1 * Math.PI, 1.9 * Math.PI); x.stroke(); }
            break;
        case 'paper:night':
            x.fillStyle = lin([[0, '#151c3d'], [1, '#43305e']]); x.fillRect(0, 0, W, H);
            for (let i = 0; i < 260; i++) blob(rnd() * W, rnd() * H, 1 + rnd() * 2.4, 1 + rnd() * 2.4, `rgba(255,246,220,${0.4 + rnd() * 0.6})`);
            blob(1330, 190, 70, 70, '#f6ecc4');
            break;
        case 'paper:rose': {
            const g = x.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, W * 0.7);
            g.addColorStop(0, '#fbe6e6'); g.addColorStop(1, '#eab9c0');
            x.fillStyle = g; x.fillRect(0, 0, W, H);
            for (let i = 0; i < 60; i++) blob(rnd() * W, rnd() * H, 10, 10, 'rgba(255,255,255,.35)');
            break;
        }
        default: { // cream paper
            const g = x.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, W * 0.68);
            g.addColorStop(0, '#f8eed8'); g.addColorStop(1, '#e3cfa6');
            x.fillStyle = g; x.fillRect(0, 0, W, H);
            for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(120,85,45,${rnd() * 0.08})`; x.fillRect(rnd() * W, rnd() * H, 2, 2); }
        }
    }
}

export class Studio {
    /** @param {{ audio, load: () => object|null, save: (data) => void }} o */
    constructor({ audio, load, save }) {
        this.audio = audio;
        this.loadData = load;
        this.saveData = save;
        this.G = null;
        this.st = null;
        this.sel = null;            // key of the picked sticker
        this.isOpen = false;
        this.onClose = null;
        this.zoom = 1; this.panX = 0; this.panY = 0;
        this.pts = new Map();       // pointers down on the page
        this.gest = null;           // what the pointers are doing
        this.undo = []; this.redo = [];
        this.stickerImgs = new Map();   // id -> { im, w, h, alpha }
        this.bgImgs = new Map();        // backdrop -> image or null
        this.tab = 'stickers'; this.kind = 'all'; this.query = '';
        this.adds = 0;
        this.canvas = $('studio-canvas');
        this.ctx = this.canvas.getContext('2d');
        this._bind();
    }

    // ------------------------------------------------------------------ opening and closing
    open(G, onClose) {
        this.G = G;
        this.onClose = onClose;
        if (!this.st) {
            let st = null;
            try { const d = this.loadData(); if (d) st = SD.deserializeStudio(d); } catch (err) { console.warn('[studio] unreadable', err); }
            this.st = st || SD.newStudio();
        }
        this.isOpen = true;
        this.sel = null; this.undo = []; this.redo = [];
        this.zoom = 1; this.panX = this.panY = 0;
        $('studio').hidden = false;
        this.renderTray();
        this.resize();
        this._ui();
        this.audio?.fx('book');
    }

    close() {
        if (!this.isOpen) return;
        this.saveNow();
        this.isOpen = false;
        this.pts.clear(); this.gest = null;
        $('studio').hidden = true;
        $('ghost').classList.remove('on');
        if (document.activeElement && $('studio').contains(document.activeElement)) document.activeElement.blur();
        const f = this.onClose; this.onClose = null;
        f?.();
    }

    get page() { return SD.page(this.st); }
    get item() { return this.sel == null ? null : SD.itemAt(this.page, this.sel); }

    // ------------------------------------------------------------------ pictures
    sticker(id) {
        let e = this.stickerImgs.get(id);
        if (e) return e;
        e = { im: null, w: 256, h: 256, alpha: null, ready: null };
        this.stickerImgs.set(id, e);
        e.ready = loadImg(elSrc(id)).then((im) => {
            const src = im || badgeCanvas(id);
            e.im = src; e.w = src.naturalWidth || src.width || 256; e.h = src.naturalHeight || src.height || 256;
            try { // the alpha mask, so a click on a sticker's transparent corner reaches the one below
                const c = document.createElement('canvas'); c.width = e.w; c.height = e.h;
                const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0);
                const d = x.getImageData(0, 0, e.w, e.h).data, a = new Uint8Array(e.w * e.h);
                for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
                e.alpha = a;
            } catch { e.alpha = null; }
            this.dirty();
        });
        return e;
    }

    backdrop(bg) {
        if (this.bgImgs.has(bg)) return this.bgImgs.get(bg);
        const src = SD.backdropSrc(bg);
        this.bgImgs.set(bg, null);
        if (src) loadImg(src).then((im) => { this.bgImgs.set(bg, im); this.dirty(); });
        return null;
    }

    /** Every picture the current page needs, loaded (for the PNG and the print). */
    async ready() {
        const P = this.page, waits = P.items.map((it) => this.sticker(it.id).ready);
        const src = SD.backdropSrc(P.bg);
        if (src) waits.push(loadImg(src).then((im) => this.bgImgs.set(P.bg, im)));
        await Promise.all(waits);
    }

    // ------------------------------------------------------------------ drawing
    dirty() {
        if (this.raf || !this.isOpen) return;
        this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); });
    }

    resize() {
        const r = this.canvas.parentElement.getBoundingClientRect();
        this.dpr = Math.min(2, window.devicePixelRatio || 1);
        this.cw = Math.max(1, r.width); this.ch = Math.max(1, r.height);
        this.canvas.width = Math.round(this.cw * this.dpr);
        this.canvas.height = Math.round(this.ch * this.dpr);
        this._clampPan();
        this.draw();
        this._ui();
    }

    /** Page → screen: the page's top-left corner on the canvas (css px) and its scale. */
    get view() {
        // room is kept under the page for the picked sticker's toolbar, so it never covers the page at full view
        const below = this.cw < 600 ? 104 : 68, fit = Math.min((this.cw - 24) / PAGE_W, (this.ch - 24 - below) / PAGE_H);
        const s = Math.max(0.01, fit * this.zoom);
        return { s, ox: (this.cw - PAGE_W * s) / 2 + this.panX, oy: (this.ch - below - PAGE_H * s) / 2 + 6 + this.panY, fit };
    }
    toPagePt(cx, cy) { const v = this.view; return { x: (cx - v.ox) / v.s, y: (cy - v.oy) / v.s }; }
    toScreen(px, py) { const v = this.view; return { x: v.ox + px * v.s, y: v.oy + py * v.s }; }

    _clampPan() {
        if (this.zoom <= 1.0001) { this.zoom = 1; this.panX = this.panY = 0; return; }
        const v = this.view, mx = Math.max(0, (PAGE_W * v.s - this.cw) / 2 + this.cw * 0.3), my = Math.max(0, (PAGE_H * v.s - this.ch) / 2 + this.ch * 0.3);
        this.panX = Math.max(-mx, Math.min(mx, this.panX));
        this.panY = Math.max(-my, Math.min(my, this.panY));
    }

    /** The page alone, in page units: what the PNG and the print get. */
    drawPage(x, P = this.page) {
        x.save();
        x.beginPath(); x.rect(0, 0, PAGE_W, PAGE_H); x.clip();
        const im = SD.backdropSrc(P.bg) ? this.backdrop(P.bg) : null;
        if (im) {
            const k = Math.max(PAGE_W / im.width, PAGE_H / im.height), w = im.width * k, h = im.height * k;
            x.fillStyle = '#e9dcc0'; x.fillRect(0, 0, PAGE_W, PAGE_H);
            x.drawImage(im, (PAGE_W - w) / 2, (PAGE_H - h) / 2, w, h);
        } else drawPaper(x, SD.backdropSrc(P.bg) ? 'paper:cream' : P.bg);
        for (const it of P.items) this._drawItem(x, it);
        x.restore();
    }

    _drawItem(x, it) {
        const e = this.sticker(it.id), { hw, hh } = SD.halfSize(it, e.w, e.h);
        x.save();
        x.translate(it.x, it.y);
        x.rotate(it.r);
        if (it.f) x.scale(-1, 1);
        if (e.im) {
            x.shadowColor = 'rgba(40, 25, 10, .32)'; x.shadowBlur = 10 * it.s; x.shadowOffsetY = 5 * it.s;
            x.drawImage(e.im, -hw, -hh, hw * 2, hh * 2);
        } else { // still loading
            x.strokeStyle = 'rgba(120, 90, 50, .5)'; x.setLineDash([10, 8]); x.lineWidth = 3;
            x.beginPath(); x.arc(0, 0, Math.min(hw, hh) * 0.8, 0, TAU); x.stroke();
        }
        x.restore();
    }

    draw() {
        if (!this.isOpen || !this.cw) return;
        const x = this.ctx, v = this.view;
        x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        x.clearRect(0, 0, this.cw, this.ch);
        // the page lies on the desk with a soft shadow
        x.save();
        x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 24; x.shadowOffsetY = 10;
        x.fillStyle = '#f5ead2'; x.fillRect(v.ox, v.oy, PAGE_W * v.s, PAGE_H * v.s);
        x.restore();
        x.save();
        x.translate(v.ox, v.oy); x.scale(v.s, v.s);
        this.drawPage(x);
        x.restore();
        this._drawSelection(x);
    }

    /** The picked sticker's frame and handles, in screen space (never in the PNG). */
    handles() {
        const it = this.item;
        if (!it) return null;
        const e = this.sticker(it.id), { hw, hh } = SD.halfSize(it, e.w, e.h);
        const corners = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([a, b]) => { const p = SD.toPage(it, a, b); return this.toScreen(p.x, p.y); });
        const topMid = SD.toPage(it, 0, -hh), ts = this.toScreen(topMid.x, topMid.y);
        const up = { x: Math.sin(it.r), y: -Math.cos(it.r) };
        const centre = this.toScreen(it.x, it.y);
        // the corner handles sit a little outside the corners, so a small sticker can still be grabbed between them
        const out = (p) => { const dx = p.x - centre.x, dy = p.y - centre.y, d = Math.hypot(dx, dy) || 1; return { x: p.x + (dx / d) * 14, y: p.y + (dy / d) * 14 }; };
        const flipSide = (i) => corners[it.f ? [1, 0, 3, 2][i] : i]; // keep the handles where they look, flipped or not
        return {
            corners,
            rot: { x: ts.x + up.x * 42, y: ts.y + up.y * 42 },
            top: ts,
            size: out(flipSide(2)),
            del: out(flipSide(0)),
            centre,
        };
    }

    _drawSelection(x) {
        const h = this.handles();
        if (!h) return;
        x.save();
        x.lineWidth = 2;
        x.strokeStyle = 'rgba(255, 244, 214, .95)'; x.setLineDash([7, 5]);
        x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 3;
        x.beginPath(); h.corners.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.closePath(); x.stroke();
        x.setLineDash([]);
        x.beginPath(); x.moveTo(h.top.x, h.top.y); x.lineTo(h.rot.x, h.rot.y); x.stroke();
        const knob = (p, fill, glyph) => {
            x.fillStyle = fill; x.strokeStyle = '#fff'; x.lineWidth = 2.5;
            x.beginPath(); x.arc(p.x, p.y, 13, 0, TAU); x.fill(); x.stroke();
            x.shadowBlur = 0; x.fillStyle = '#fff'; x.font = 'bold 15px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
            x.fillText(glyph, p.x, p.y + 1); x.shadowBlur = 3;
        };
        knob(h.rot, '#c98d35', '⟳');
        knob(h.size, '#5f7d3f', '⤡');
        knob(h.del, '#b85a62', '×');
        x.restore();
    }

    // ------------------------------------------------------------------ hit testing
    /** The topmost sticker under a page point, ignoring its transparent parts. */
    hit(px, py) {
        const P = this.page;
        for (let i = P.items.length - 1; i >= 0; i--) {
            const it = P.items[i], e = this.sticker(it.id), { hw, hh } = SD.halfSize(it, e.w, e.h), l = SD.toLocal(it, px, py);
            if (Math.abs(l.x) > hw || Math.abs(l.y) > hh) continue;
            if (it.k === this.sel || !e.alpha) return it; // the picked one can be grabbed anywhere in its frame
            const u = Math.min(e.w - 1, Math.floor(((l.x + hw) / (2 * hw)) * e.w)), v = Math.min(e.h - 1, Math.floor(((l.y + hh) / (2 * hh)) * e.h));
            if (e.alpha[v * e.w + u] > 40) return it;
        }
        return null;
    }

    _handleAt(cx, cy) {
        const h = this.handles();
        if (!h) return null;
        const r = matchMedia('(pointer: coarse)').matches ? 24 : 17;
        const near = ['size', 'rot', 'del'].filter((n) => Math.hypot(h[n].x - cx, h[n].y - cy) <= r)
            .sort((a, b) => Math.hypot(h[a].x - cx, h[a].y - cy) - Math.hypot(h[b].x - cx, h[b].y - cy));
        if (!near.length) return null;
        // a press on the sticker itself moves it: peeling needs the × itself, never a near miss
        const p = this.toPagePt(cx, cy);
        if (near[0] === 'del' && this.hit(p.x, p.y)?.k === this.sel) return near[1] || null;
        return near[0];
    }

    // ------------------------------------------------------------------ changes, undo and saving
    /** Remember the page as it is now, before a change. */
    snap() {
        this.undo.push({ at: this.st.at, page: JSON.stringify(this.page) });
        if (this.undo.length > 60) this.undo.shift();
        this.redo = [];
    }
    _swap(from, to) {
        const s = from.pop();
        if (!s) return false;
        if (s.at !== this.st.at) { from.length = 0; return false; }
        to.push({ at: this.st.at, page: JSON.stringify(this.page) });
        this.st.pages[this.st.at] = JSON.parse(s.page);
        if (!this.item) this.sel = null;
        this.changed(false);
        return true;
    }
    doUndo() { if (this._swap(this.undo, this.redo)) this.audio?.fx('peel', { vol: 0.4 }); }
    doRedo() { if (this._swap(this.redo, this.undo)) this.audio?.fx('peel', { vol: 0.4 }); }

    changed(save = true) {
        this.dirty();
        this._ui();
        if (save) this.queueSave();
    }
    queueSave() { clearTimeout(this.saveTimer); this.saveTimer = setTimeout(() => this.saveNow(), 300); }
    saveNow() { clearTimeout(this.saveTimer); if (this.st) this.saveData(SD.serializeStudio(this.st)); }

    /** Add a sticker at a page point (or near the middle of what you can see), picked. */
    add(id, at = null) {
        if (!this.isOpen) return null;
        let p = at;
        if (!p) {
            const c = this.toPagePt(this.cw / 2, this.ch / 2), n = this.adds++ % 6;
            p = { x: c.x + (n - 2.5) * 34, y: c.y + (n - 2.5) * 22 };
        }
        this.snap();
        const s = Math.max(0.4, Math.min(1, 1 / this.zoom)); // about the same size on screen however far you zoomed in
        const it = SD.addSticker(this.st, id, p.x, p.y, s);
        if (!it) { this.undo.pop(); toast(`A page holds ${SD.MAX_ITEMS} stickers at most.`, { warn: true }); return null; }
        this.sel = it.k;
        this.audio?.fx('place');
        this.changed();
        return it;
    }

    /** Change the picked sticker. `step` is a change from its current place, size and turn. */
    nudge({ dx = 0, dy = 0, ds = 1, dr = 0, flip = false } = {}, undoable = true) {
        const it = this.item;
        if (!it) return;
        if (undoable) this.snap();
        SD.setItem(this.st, it.k, { x: it.x + dx, y: it.y + dy, s: it.s * ds, r: it.r + dr, f: flip ? !it.f : it.f });
        this.changed();
    }

    peel() {
        const it = this.item;
        if (!it) return;
        this.snap();
        SD.removeItem(this.st, it.k);
        this.sel = null;
        this.audio?.fx('peel');
        this.changed();
    }
    copy() {
        const it = this.item;
        if (!it) return;
        this.snap();
        const c = SD.duplicate(this.st, it.k);
        if (c) { this.sel = c.k; this.audio?.fx('place'); } else this.undo.pop();
        this.changed();
    }
    restack(how) {
        const it = this.item;
        if (!it) return;
        this.snap();
        if (!SD.restack(this.st, it.k, how)) this.undo.pop();
        this.changed();
    }
    setBackdrop(bg) {
        if (bg === this.page.bg) return;
        this.snap();
        SD.setBackdrop(this.st, bg);
        this.audio?.fx('page');
        this.changed();
        this.renderTray();
    }
    newPage() {
        if (!SD.addPage(this.st)) { toast(`The studio holds ${SD.MAX_PAGES} pages. Delete one to make room.`, { warn: true }); return; }
        this._pageChanged();
    }
    deletePage() {
        const P = this.page;
        if (P.items.length && !window.confirm(this.st.pages.length > 1 ? 'Throw this page away?' : 'Peel every sticker off this page?')) return;
        SD.deletePage(this.st);
        this._pageChanged();
    }
    gotoPage(d) { if (SD.gotoPage(this.st, this.st.at + d)) this._pageChanged(); }
    _pageChanged() {
        this.sel = null; this.undo = []; this.redo = [];
        this.zoom = 1; this.panX = this.panY = 0;
        this.audio?.fx('page');
        this.changed();
        this.renderTray();
    }

    setZoom(z, cx = this.cw / 2, cy = this.ch / 2) {
        const before = this.toPagePt(cx, cy);
        this.zoom = Math.max(1, Math.min(MAX_ZOOM, z));
        const after = this.toScreen(before.x, before.y);
        this.panX += cx - after.x; this.panY += cy - after.y;
        this._clampPan();
        this.dirty();
        this._ui();
    }

    // ------------------------------------------------------------------ saving a picture, printing
    async picture() {
        await this.ready();
        const c = document.createElement('canvas');
        c.width = PAGE_W; c.height = PAGE_H;
        this.drawPage(c.getContext('2d'));
        return c;
    }
    fileName() { return `storycrafter-page-${this.st.at + 1}.png`; }

    async savePng() {
        const c = await this.picture();
        const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
        if (!blob) { toast('That picture could not be made.', { warn: true }); return; }
        const url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = this.fileName();
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        this.audio?.fx('craft');
        toast(`Saved ${this.fileName()}`);
    }

    async print() {
        const c = await this.picture();
        const img = $('print-img');
        await new Promise((res) => { img.onload = res; img.onerror = res; img.src = c.toDataURL('image/png'); });
        this.audio?.fx('page');
        // only a print started here is just the page; Ctrl+P anywhere else prints the screen as usual
        document.body.classList.add('print-studio');
        const done = () => { document.body.classList.remove('print-studio'); window.removeEventListener('afterprint', done); };
        window.addEventListener('afterprint', done);
        window.print();
        setTimeout(done, 1000); // (where print() does not wait for the dialog, or afterprint never comes)
    }

    // ------------------------------------------------------------------ the tray: stickers and backdrops
    renderTray() {
        if (!this.isOpen) return;
        for (const b of $('studio-tabs').children) b.classList.toggle('on', b.dataset.tab === this.tab);
        $('studio-kinds').hidden = this.tab !== 'stickers';
        $('studio-find').hidden = this.tab !== 'stickers';
        for (const b of $('studio-kinds').children) b.classList.toggle('on', b.dataset.kind === this.kind);
        const grid = $('studio-grid');
        grid.classList.toggle('bds', this.tab === 'backdrops');
        const frag = document.createDocumentFragment();
        if (this.tab === 'stickers') {
            const q = this.query.trim().toLowerCase();
            const ids = SD.stickers(this.G).filter((id) => (this.kind === 'all' || BY_ID[id].tags[0] === this.kind) && (!q || BY_ID[id].name.toLowerCase().includes(q))).reverse();
            for (const id of ids) {
                const n = document.createElement('button');
                n.className = 'stk'; n.dataset.id = id; n.title = `${BY_ID[id].name} (tap to add, or drag onto the page)`;
                n.innerHTML = '<img alt="" loading="lazy" decoding="async"><span></span>';
                n.querySelector('img').src = elSrc(id);
                n.querySelector('span').textContent = BY_ID[id].name;
                frag.appendChild(n);
            }
            const all = SD.stickers(this.G).length >= Object.keys(BY_ID).length;
            $('studio-note').textContent = !ids.length ? 'No stickers match.' : `${ids.length} sticker${ids.length === 1 ? '' : 's'}.${all ? '' : ' Find more by telling tales!'}`;
        } else {
            for (const g of SD.backdrops(this.G)) {
                const h = document.createElement('h4'); h.textContent = g.title; frag.appendChild(h);
                for (const bg of g.items) {
                    const n = document.createElement('button');
                    n.className = 'bd' + (bg === this.page.bg ? ' on' : ''); n.dataset.bg = bg; n.title = SD.backdropName(bg);
                    const src = SD.backdropSrc(bg);
                    if (src) n.innerHTML = `<img alt="" loading="lazy" decoding="async" src="${src}">`;
                    else n.innerHTML = `<i class="paper ${bg.split(':')[1]}"></i>`;
                    const s = document.createElement('span'); s.textContent = SD.backdropName(bg); n.appendChild(s);
                    frag.appendChild(n);
                }
            }
            $('studio-note').textContent = 'Visit places and fill pages to unlock more backdrops.';
        }
        grid.replaceChildren(frag);
    }

    /** Buttons that follow the state: the page count, undo, zoom, and the picked sticker's toolbar. */
    _ui() {
        if (!this.isOpen) return;
        $('studio-pageno').textContent = window.innerWidth < 761 ? `${this.st.at + 1} / ${this.st.pages.length}` : `Page ${this.st.at + 1} of ${this.st.pages.length}`;
        $('studio-prev').disabled = this.st.at === 0;
        $('studio-next').disabled = this.st.at >= this.st.pages.length - 1;
        $('studio-undo').disabled = !this.undo.length;
        $('studio-redo').disabled = !this.redo.length;
        $('studio-zoomv').textContent = `${Math.round(this.zoom * 100)}%`;
        $('studio-zoomout').disabled = this.zoom <= 1;
        $('studio-zoomin').disabled = this.zoom >= MAX_ZOOM;
        const it = this.item;
        $('studio-sel').hidden = !it;
        $('studio-empty').hidden = this.page.items.length > 0;
        if (it) $('studio-selname').textContent = BY_ID[it.id].name;
    }

    // ------------------------------------------------------------------ input
    _bind() {
        const cv = this.canvas;
        new ResizeObserver(() => { if (this.isOpen) this.resize(); }).observe(cv.parentElement);
        cv.addEventListener('pointerdown', (e) => this._down(e));
        cv.addEventListener('pointermove', (e) => this._move(e));
        cv.addEventListener('pointerup', (e) => this._up(e));
        cv.addEventListener('pointercancel', (e) => this._up(e));
        cv.addEventListener('wheel', (e) => this._wheel(e), { passive: false });
        cv.addEventListener('contextmenu', (e) => e.preventDefault());
        cv.addEventListener('pointermove', (e) => { if (!this.pts.size && e.pointerType === 'mouse') this._hover(e); });

        $('studio-top').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-act]'); if (!b || b.disabled) return;
            const a = b.dataset.act;
            if (a === 'close') this.close();
            else if (a === 'prev') this.gotoPage(-1);
            else if (a === 'next') this.gotoPage(1);
            else if (a === 'newpage') this.newPage();
            else if (a === 'delpage') this.deletePage();
            else if (a === 'undo') this.doUndo();
            else if (a === 'redo') this.doRedo();
            else if (a === 'zoomin') this.setZoom(this.zoom * 1.25);
            else if (a === 'zoomout') this.setZoom(this.zoom / 1.25);
            else if (a === 'fit') this.setZoom(1);
            else if (a === 'png') this.savePng();
            else if (a === 'print') this.print();
        });
        $('studio-sel').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-act]'); if (!b) return;
            const a = b.dataset.act;
            if (a === 'left') this.nudge({ dr: -15 * DEG });
            else if (a === 'right') this.nudge({ dr: 15 * DEG });
            else if (a === 'smaller') this.nudge({ ds: 1 / 1.15 });
            else if (a === 'bigger') this.nudge({ ds: 1.15 });
            else if (a === 'flip') this.nudge({ flip: true });
            else if (a === 'up') this.restack('top');
            else if (a === 'down') this.restack('bottom');
            else if (a === 'copy') this.copy();
            else if (a === 'peel') this.peel();
            else if (a === 'done') { this.sel = null; this.changed(false); }
        });
        $('studio-tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) { this.tab = b.dataset.tab; this.renderTray(); } });
        $('studio-kinds').addEventListener('click', (e) => { const b = e.target.closest('button[data-kind]'); if (b) { this.kind = b.dataset.kind; this.renderTray(); } });
        $('studio-find').addEventListener('input', (e) => { this.query = e.target.value; this.renderTray(); });

        // the tray: tap a sticker to add it, or drag it onto the page; tap a backdrop to use it
        const grid = $('studio-grid');
        grid.addEventListener('click', (e) => {
            if (this.justDragged) { this.justDragged = false; return; }
            const s = e.target.closest('.stk'); if (s) { this.add(s.dataset.id); return; }
            const b = e.target.closest('.bd'); if (b) this.setBackdrop(b.dataset.bg);
        });
        grid.addEventListener('pointerdown', (e) => {
            const s = e.target.closest('.stk'); if (!s || e.button > 0) return;
            this.trayPress = { id: s.dataset.id, x: e.clientX, y: e.clientY, pid: e.pointerId, type: e.pointerType, drag: false };
        });
        window.addEventListener('pointermove', (e) => {
            const p = this.trayPress; if (!p || p.pid !== e.pointerId) return;
            const dx = e.clientX - p.x, dy = e.clientY - p.y;
            if (!p.drag) {
                if (Math.hypot(dx, dy) < 8) return;
                if (p.type !== 'mouse' && Math.abs(dy) > Math.abs(dx)) { this.trayPress = null; return; } // a finger scrolling the tray
                p.drag = true;
                const g = $('ghost'); g.innerHTML = `<img src="${elSrc(p.id)}" alt="">`; g.classList.add('on');
                this.audio?.fx('peel', { vol: 0.6 });
            }
            $('ghost').style.transform = `translate(${e.clientX - 55}px, ${e.clientY - 55}px)`;
        });
        const end = (e) => {
            const p = this.trayPress; if (!p || p.pid !== e.pointerId) return;
            this.trayPress = null;
            if (!p.drag) return;
            $('ghost').classList.remove('on');
            this.justDragged = true; setTimeout(() => { this.justDragged = false; }, 60);
            const r = this.canvas.getBoundingClientRect();
            if (e.type === 'pointerup' && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
                const pt = this.toPagePt(e.clientX - r.left, e.clientY - r.top);
                if (pt.x >= 0 && pt.y >= 0 && pt.x <= PAGE_W && pt.y <= PAGE_H) this.add(p.id, pt);
            }
        };
        window.addEventListener('pointerup', end);
        window.addEventListener('pointercancel', end);

        window.addEventListener('keydown', (e) => this._key(e));
    }

    _local(e) { const r = this.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

    _hover(e) {
        const c = this._local(e), h = this._handleAt(c.x, c.y);
        let cur = 'default';
        if (h === 'rot') cur = 'grab';
        else if (h === 'size') cur = 'nwse-resize';
        else if (h === 'del') cur = 'pointer';
        else { const p = this.toPagePt(c.x, c.y); if (this.hit(p.x, p.y)) cur = 'move'; else if (this.zoom > 1) cur = 'grab'; }
        this.canvas.style.cursor = cur;
    }

    _down(e) {
        if (e.button > 0) return;
        e.preventDefault();
        this.canvas.setPointerCapture?.(e.pointerId);
        const c = this._local(e);
        this.pts.set(e.pointerId, c);
        if (this.pts.size === 2) { this._startPinch(); return; }
        if (this.pts.size > 2) return;
        const it = this.item, h = this._handleAt(c.x, c.y);
        if (it && h === 'del') { this.peel(); this.gest = null; return; }
        if (it && h) {
            const ctr = this.toScreen(it.x, it.y);
            this.gest = h === 'rot'
                ? { kind: 'rot', a0: Math.atan2(c.y - ctr.y, c.x - ctr.x), r0: it.r, moved: false }
                : { kind: 'size', d0: Math.max(8, Math.hypot(c.x - ctr.x, c.y - ctr.y)), s0: it.s, moved: false };
            return;
        }
        const p = this.toPagePt(c.x, c.y), hit = this.hit(p.x, p.y);
        if (hit) {
            if (this.sel !== hit.k) { this.sel = hit.k; this.audio?.fx('peel', { vol: 0.35 }); }
            this.gest = { kind: 'move', dx: hit.x - p.x, dy: hit.y - p.y, moved: false, x0: c.x, y0: c.y };
        } else {
            // empty page: let go of the picked sticker when the finger lifts, unless it panned or a second finger came
            // (two fingers anywhere size and turn the picked sticker)
            this.gest = { kind: this.zoom > 1 ? 'pan' : 'none', x0: c.x, y0: c.y, px: this.panX, py: this.panY, letGo: true, moved: false };
        }
        this.changed(false);
    }

    _startPinch() {
        const [a, b] = [...this.pts.values()], it = this.item;
        const g = { d0: Math.max(10, Math.hypot(b.x - a.x, b.y - a.y)), a0: Math.atan2(b.y - a.y, b.x - a.x), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, moved: false };
        if (this.gest?.moved && this.gest.kind !== 'pan') this.saveNow();
        this.gest = it ? { ...g, kind: 'pinch', s0: it.s, r0: it.r } : { ...g, kind: 'pinchview', z0: this.zoom, px: this.panX, py: this.panY };
    }

    _move(e) {
        if (!this.pts.has(e.pointerId)) return;
        const c = this._local(e);
        this.pts.set(e.pointerId, c);
        const g = this.gest, it = this.item;
        if (!g) return;
        const begin = () => { if (!g.moved) { g.moved = true; if (g.kind !== 'pan' && g.kind !== 'pinchview') this.snap(); } };
        if (g.kind === 'move' && it) {
            if (!g.moved && Math.hypot(c.x - g.x0, c.y - g.y0) < 3) return;
            begin();
            const p = this.toPagePt(c.x, c.y);
            SD.setItem(this.st, it.k, { x: p.x + g.dx, y: p.y + g.dy });
        } else if (g.kind === 'rot' && it) {
            begin();
            const ctr = this.toScreen(it.x, it.y);
            let r = g.r0 + Math.atan2(c.y - ctr.y, c.x - ctr.x) - g.a0;
            if (e.shiftKey) r = Math.round(r / (15 * DEG)) * 15 * DEG;
            SD.setItem(this.st, it.k, { r });
        } else if (g.kind === 'size' && it) {
            begin();
            const ctr = this.toScreen(it.x, it.y);
            SD.setItem(this.st, it.k, { s: g.s0 * Math.hypot(c.x - ctr.x, c.y - ctr.y) / g.d0 });
        } else if (g.kind === 'none') {
            if (Math.hypot(c.x - g.x0, c.y - g.y0) > 6) g.moved = true;
            return;
        } else if (g.kind === 'pan') {
            if (Math.hypot(c.x - g.x0, c.y - g.y0) > 6) g.moved = true;
            this.panX = g.px + c.x - g.x0; this.panY = g.py + c.y - g.y0;
            this._clampPan();
        } else if ((g.kind === 'pinch' || g.kind === 'pinchview') && this.pts.size >= 2) {
            const [a, b] = [...this.pts.values()];
            const k = Math.hypot(b.x - a.x, b.y - a.y) / g.d0, da = Math.atan2(b.y - a.y, b.x - a.x) - g.a0;
            begin();
            if (g.kind === 'pinch' && it) SD.setItem(this.st, it.k, { s: g.s0 * k, r: g.r0 + da });
            else if (g.kind === 'pinchview') {
                const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
                this.zoom = g.z0; this.panX = g.px; this.panY = g.py;
                this.setZoom(g.z0 * k, g.mid.x, g.mid.y);
                this.panX += mid.x - g.mid.x; this.panY += mid.y - g.mid.y;
                this._clampPan();
            }
        }
        this.dirty();
        if (g.kind !== 'pan' && g.kind !== 'pinchview') this._ui();
    }

    _up(e) {
        if (!this.pts.has(e.pointerId)) return;
        this.pts.delete(e.pointerId);
        const g = this.gest;
        if (g?.moved && !['pan', 'pinchview', 'none'].includes(g.kind)) { this.audio?.fx('place', { vol: 0.5 }); this.queueSave(); }
        if (g?.letGo && !g.moved && this.pts.size === 0) { this.sel = null; this.dirty(); }
        if (this.pts.size === 0) this.gest = null;
        else if (g && (g.kind === 'pinch' || g.kind === 'pinchview')) this.gest = null; // one finger left: wait for a fresh touch
        this._ui();
    }

    _wheel(e) {
        e.preventDefault();
        const c = this._local(e), it = this.item;
        const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        const over = it && !e.ctrlKey && (() => { const p = this.toPagePt(c.x, c.y); return this.hit(p.x, p.y)?.k === it.k; })();
        if (over) {
            const now = performance.now();
            if (now - (this.wheelAt || 0) > 700) this.snap();
            this.wheelAt = now;
            if (e.shiftKey) SD.setItem(this.st, it.k, { r: it.r + Math.sign(dy || e.deltaX) * 5 * DEG });
            else SD.setItem(this.st, it.k, { s: it.s * Math.exp(-dy * 0.0015) });
            this.changed();
            return;
        }
        this.setZoom(this.zoom * Math.exp(-dy * 0.0018), c.x, c.y);
    }

    _key(e) {
        if (!this.isOpen) return;
        if (e.target.closest?.('input, select, textarea')) { if (e.key === 'Escape') e.target.blur(); return; }
        const k = e.key, mod = e.ctrlKey || e.metaKey;
        let done = true;
        if (mod && k.toLowerCase() === 'z') { if (e.shiftKey) this.doRedo(); else this.doUndo(); }
        else if (mod && k.toLowerCase() === 'y') this.doRedo();
        else if (mod && k.toLowerCase() === 's') this.savePng();
        else if (mod && k.toLowerCase() === 'p') this.print();
        else if (mod || e.altKey) done = false;
        else if (k === 'Escape') { if (this.item) { this.sel = null; this.changed(false); } else this.close(); }
        else if (!this.item) {
            if (k === '+' || k === '=') this.setZoom(this.zoom * 1.25);
            else if (k === '-' || k === '_') this.setZoom(this.zoom / 1.25);
            else if (k === '0') this.setZoom(1);
            else if (k === 'PageDown') this.gotoPage(1);
            else if (k === 'PageUp') this.gotoPage(-1);
            else done = false;
        } else {
            const step = e.shiftKey ? 50 : 10;
            if (k === 'ArrowLeft') this.nudge({ dx: -step }, !e.repeat);
            else if (k === 'ArrowRight') this.nudge({ dx: step }, !e.repeat);
            else if (k === 'ArrowUp') this.nudge({ dy: -step }, !e.repeat);
            else if (k === 'ArrowDown') this.nudge({ dy: step }, !e.repeat);
            else if (k === '[' || k === 'q') this.nudge({ dr: -(e.shiftKey ? 1 : 15) * DEG }, !e.repeat);
            else if (k === ']' || k === 'e') this.nudge({ dr: (e.shiftKey ? 1 : 15) * DEG }, !e.repeat);
            else if (k === '+' || k === '=') this.nudge({ ds: 1.1 }, !e.repeat);
            else if (k === '-' || k === '_') this.nudge({ ds: 1 / 1.1 }, !e.repeat);
            else if (k.toLowerCase() === 'f') this.nudge({ flip: true });
            else if (k.toLowerCase() === 'd') this.copy();
            else if (k === 'PageUp') this.restack('up');
            else if (k === 'PageDown') this.restack('down');
            else if (k === 'Home') this.restack('top');
            else if (k === 'End') this.restack('bottom');
            else if (k === 'Delete' || k === 'Backspace') this.peel();
            else if (k === 'Tab') { // step through the stickers on the page
                const P = this.page, i = P.items.findIndex((x) => x.k === this.sel);
                this.sel = P.items[(i + (e.shiftKey ? -1 : 1) + P.items.length) % P.items.length].k;
                this.changed(false);
            } else done = false;
        }
        if (done) { e.preventDefault(); e.stopImmediatePropagation(); } // (Esc closing the studio must not also open the book's menu)
    }
}
